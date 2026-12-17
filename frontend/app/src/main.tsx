import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource/dm-sans/400.css'
import '@fontsource/dm-sans/500.css'
import '@fontsource/dm-sans/600.css'
import '@fontsource/dm-sans/700.css'
import '@fontsource/dynapuff/600.css'
import App from './App'
// Player component styles stay first: the global sheets were authored to follow them.
import './canvas-question.css'
import './generation-water.css'
import './generation-progress.css'
import './styles.css'
import './courses.css'
import './workspace.css'

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
