import DefaultTheme from 'vitepress/theme'
import WorkspacePreview from './WorkspacePreview.vue'
import WorkspaceTour from './WorkspaceTour.vue'
import InstallCommand from './InstallCommand.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('WorkspacePreview', WorkspacePreview)
    app.component('WorkspaceTour', WorkspaceTour)
    app.component('InstallCommand', InstallCommand)
  },
}
