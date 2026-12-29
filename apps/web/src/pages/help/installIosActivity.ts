/** The activity event for viewing the iPhone install page. */
export function buildInstallIosPageActivity() {
  return {
    eventType: 'help_install_ios_page_viewed',
    eventData: {
      page: 'install_ios',
    },
  }
}
