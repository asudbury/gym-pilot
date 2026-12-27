import { logger } from '@gym-pilot/shared'
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { InternalServerErrorPage } from '../pages/errors/InternalServerErrorPage'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  }

  public static getDerivedStateFromError(_: Error): State {
    return {
      hasError: true,
    }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    logger.error('Uncaught error:', error, errorInfo)
  }

  public render(): ReactNode {
    const content: ReactNode = this.state.hasError ? (
      <InternalServerErrorPage />
    ) : (
      this.props.children
    )
    return content
  }
}

export default ErrorBoundary
