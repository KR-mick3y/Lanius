import DefaultTheme from 'vitepress/theme'
import WorkspacePreview from './WorkspacePreview.vue'
import InstallCommand from './InstallCommand.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('WorkspacePreview', WorkspacePreview)
    app.component('InstallCommand', InstallCommand)
  },
}
