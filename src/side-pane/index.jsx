import { render } from 'preact'
import App from './App.jsx'
import './styles/pane.css'

export function mount(el) {
  render(<App />, el);
}
