import DefaultTheme from 'vitepress/theme'
import WorkspacePreview from './WorkspacePreview.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('WorkspacePreview', WorkspacePreview)
  },
}
