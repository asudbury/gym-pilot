/**
 * React context for workout plans, their assignments to users, and the user
 * list. `PlanProvider` loads everything on mount, saves plans and assignments
 * whenever they change, and exposes both the full lists and the "visible"
 * lists filtered for the signed-in viewer (see `plans/planVisibility.ts`).
 */
import type {
  Assignment,
  Plan,
  PlanSession,
  User,
  UserRole,
} from "@gym-pilot/types";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { listSupabaseProfiles } from "./gymPilotSupabase";
import { logger } from "./logging";
import {
  buildUserSlug,
  createAssignmentCopy,
  hasAnyPlanItems,
  normalizePlanSessions,
} from "./plans/planNormalization";
import {
  loadStoredAssignments,
  loadStoredPlans,
  resolveCurrentViewer,
  saveAssignments,
  savePlans,
} from "./plans/planStorage";
import {
  filterAssignmentsForViewer,
  filterPlansForViewer,
  filterUsersForViewer,
  type PlanViewer,
} from "./plans/planVisibility";
import { createUUID, normalizeUserRoles } from "./utils";

type PlanContextValue = {
  plans: Plan[];
  assignments: Assignment[];
  users: User[];
  visiblePlans: Plan[];
  visibleAssignments: Assignment[];
  visibleUsers: User[];
  createPlan: (planName: string, planSessions?: PlanSession[]) => void;
  createPlanForPeople: (
    personInput: string | string[] | undefined,
    planSessions?: PlanSession[],
  ) => void;
  /** `assignedUserIds` is ignored: use `assignUsersToPlan` for that. */
  updatePlan: (
    planId: string,
    planName: string,
    planSessions?: PlanSession[],
    assignedUserIds?: string[],
  ) => void;
  /** Makes `assignedUserIds` the full set of users assigned to the plan. */
  assignUsersToPlan: (planId: string, assignedUserIds: string[]) => void;
  updateAssignment: (
    assignmentId: string,
    planName: string,
    planSessions?: PlanSession[],
  ) => void;
  /** Records a completed-exercise value on every assignment of the plan. */
  updatePlanExercise: (
    planId: string,
    exerciseId: string,
    value: string,
  ) => void;
  /** Deletes the plan and all of its assignments. */
  deletePlan: (planId: string) => void;
  deleteAssignment: (assignmentId: string) => void;
  /** Adds a local user, or returns the existing one with the same name. */
  createUser: (
    name: string,
    roles?: UserRole | UserRole[],
    trainerId?: string | null,
  ) => User | undefined;
};

const PlanContext = createContext<PlanContextValue | undefined>(undefined);

/** Fired by the web app whenever the signed-in user changes. */
const AUTH_UPDATED_EVENT = "gym-pilot-auth-updated";

export function PlanProvider({ children }: { children: ReactNode }) {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [plansHydrated, setPlansHydrated] = useState(false);
  const [assignmentsHydrated, setAssignmentsHydrated] = useState(false);
  const [viewer, setViewer] = useState<PlanViewer>({});

  useEffect(() => {
    let isActive = true;

    const syncViewer = async () => {
      const resolvedViewer = await resolveCurrentViewer();

      if (isActive) {
        setViewer(resolvedViewer);
      }
    };

    void syncViewer();
    window.addEventListener(AUTH_UPDATED_EVENT, syncViewer);

    return () => {
      isActive = false;
      window.removeEventListener(AUTH_UPDATED_EVENT, syncViewer);
    };
  }, []);

  useEffect(() => {
    let isActive = true;

    void loadStoredPlans().then((storedPlans) => {
      if (isActive) {
        setPlans(storedPlans);
        setPlansHydrated(true);
      }
    });
    void loadStoredAssignments().then((storedAssignments) => {
      if (isActive) {
        setAssignments(storedAssignments);
        setAssignmentsHydrated(true);
      }
    });

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    let isActive = true;

    void listSupabaseProfiles().then((profiles) => {
      if (!isActive) {
        return;
      }

      setUsers(
        profiles.map((profile) => {
          const roles = normalizeUserRoles(profile.roles);
          const name = profile.friendly_name?.trim() || profile.user_id;

          return {
            id: profile.user_id,
            name,
            slug: buildUserSlug(name),
            role: roles[0] ?? "client",
            roles,
            trainerId: profile.trainer_id ?? null,
            applicationName: profile.application_name?.trim() || null,
            gymBrand: profile.gym_brand?.trim() || null,
            gymName: null,
          };
        }),
      );
    });

    return () => {
      isActive = false;
    };
  }, [viewer.id, viewer.role]);

  // Save only after the first load, so the empty initial state never
  // overwrites what is stored.
  useEffect(() => {
    if (plansHydrated) {
      logger.info("[PlanContext] Saving plans", { count: plans.length });
      void savePlans(plans);
    }
  }, [plans, plansHydrated]);

  useEffect(() => {
    if (assignmentsHydrated) {
      logger.info("[PlanContext] Saving assignments", {
        count: assignments.length,
      });
      void saveAssignments(assignments);
    }
  }, [assignments, assignmentsHydrated]);

  const addPlan = (planName: string, planSessions?: PlanSession[]) => {
    const sessions = normalizePlanSessions(planSessions);

    if (!hasAnyPlanItems(sessions)) {
      return;
    }

    setPlans((current) => [
      ...current,
      {
        id: createUUID(),
        planName,
        planSessions: sessions,
        createdByUserId: viewer.id,
      },
    ]);
  };

  const createPlan = (planName: string, planSessions?: PlanSession[]) => {
    const trimmedName = planName.trim();

    if (trimmedName) {
      addPlan(trimmedName, planSessions);
    }
  };

  const createPlanForPeople = (
    personInput: string | string[] | undefined,
    planSessions?: PlanSession[],
  ) => {
    const people = (
      Array.isArray(personInput) ? personInput : [personInput ?? ""]
    )
      .map((value) => value.trim())
      .filter(Boolean);

    addPlan(
      people.length > 0 ? people.join(", ") : "Untitled plan",
      planSessions,
    );
  };

  const updatePlan = (
    planId: string,
    planName: string,
    planSessions?: PlanSession[],
  ) => {
    const trimmedName = planName.trim();

    if (!trimmedName) {
      return;
    }

    setPlans((current) =>
      current.map((plan) =>
        plan.id === planId
          ? {
              ...plan,
              planName: trimmedName,
              planSessions: normalizePlanSessions(
                planSessions ?? plan.planSessions,
              ),
            }
          : plan,
      ),
    );
  };

  const assignUsersToPlan = (planId: string, assignedUserIds: string[]) => {
    const basePlan = plans.find((plan) => plan.id === planId);

    if (!basePlan) {
      return;
    }

    const wantedIds = new Set(
      (assignedUserIds ?? []).filter(
        (value) => typeof value === "string" && value.trim() !== "",
      ),
    );
    const assignedUsers = users.filter((user) => wantedIds.has(user.id));

    setAssignments((current) => {
      const nextForPlan = assignedUsers.map((user) => {
        const existing = current.find(
          (assignment) =>
            assignment.planId === planId &&
            assignment.assignedUserId === user.id,
        );

        return existing
          ? {
              ...existing,
              assignedUserName: user.name,
              completedExercises: existing.completedExercises ?? {},
            }
          : createAssignmentCopy(basePlan, user, viewer.id);
      });

      return [
        ...current.filter((assignment) => assignment.planId !== planId),
        ...nextForPlan,
      ];
    });
  };

  const updateAssignment = (
    assignmentId: string,
    planName: string,
    planSessions?: PlanSession[],
  ) => {
    const trimmedName = planName.trim();
    const sessions = normalizePlanSessions(planSessions);

    if (!trimmedName || !hasAnyPlanItems(sessions)) {
      return;
    }

    setAssignments((current) =>
      current.map((assignment) =>
        assignment.id === assignmentId
          ? {
              ...assignment,
              assignmentName: assignment.assignmentName || trimmedName,
              planName: trimmedName,
              planSessions: sessions,
            }
          : assignment,
      ),
    );
  };

  const updatePlanExercise = (
    planId: string,
    exerciseId: string,
    value: string,
  ) => {
    setAssignments((current) =>
      current.map((assignment) =>
        assignment.planId === planId
          ? {
              ...assignment,
              completedExercises: {
                ...(assignment.completedExercises ?? {}),
                [exerciseId]: value,
              },
            }
          : assignment,
      ),
    );
  };

  const deletePlan = (planId: string) => {
    setPlans((current) => current.filter((plan) => plan.id !== planId));
    setAssignments((current) =>
      current.filter((assignment) => assignment.planId !== planId),
    );
  };

  const deleteAssignment = (assignmentId: string) => {
    setAssignments((current) =>
      current.filter((assignment) => assignment.id !== assignmentId),
    );
  };

  const createUser = (
    name: string,
    roles: UserRole | UserRole[] = "client",
    trainerId?: string | null,
  ) => {
    const trimmedName = name.trim();

    if (!trimmedName) {
      return undefined;
    }

    const duplicate = users.find(
      (user) => user.name.toLowerCase() === trimmedName.toLowerCase(),
    );

    if (duplicate) {
      return duplicate;
    }

    const resolvedRoles = normalizeUserRoles(
      Array.isArray(roles) ? roles : [roles],
    );
    const nextUser: User = {
      id: createUUID(),
      name: trimmedName,
      slug: buildUserSlug(trimmedName),
      role: resolvedRoles[0] ?? "client",
      roles: resolvedRoles,
      trainerId: resolvedRoles.includes("client") ? (trainerId ?? null) : null,
      applicationName: null,
      gymBrand: null,
      gymName: null,
    };

    setUsers((current) => [...current, nextUser]);
    return nextUser;
  };

  const visiblePlans = useMemo(
    () => filterPlansForViewer(plans, users, viewer),
    [plans, users, viewer],
  );
  const visibleAssignments = useMemo(
    () => filterAssignmentsForViewer(assignments, users, viewer),
    [assignments, users, viewer],
  );
  const visibleUsers = useMemo(
    () => filterUsersForViewer(users, viewer),
    [users, viewer],
  );

  // The actions read `plans`, `users` and `viewer`, so the value must change
  // whenever they do.
  const value = useMemo<PlanContextValue>(
    () => ({
      plans,
      assignments,
      users,
      visiblePlans,
      visibleAssignments,
      visibleUsers,
      createPlan,
      createPlanForPeople,
      updatePlan,
      assignUsersToPlan,
      updateAssignment,
      updatePlanExercise,
      deletePlan,
      deleteAssignment,
      createUser,
    }),
    [
      plans,
      assignments,
      users,
      viewer,
      visiblePlans,
      visibleAssignments,
      visibleUsers,
    ],
  );

  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>;
}

export function usePlan() {
  const context = useContext(PlanContext);

  if (!context) {
    throw new Error("usePlan must be used within a PlanProvider");
  }

  return context;
}
