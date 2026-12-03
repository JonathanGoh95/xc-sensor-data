import './App.css'
import Authentication from './components/Authentication'
import Title from './components/Title'
import ThemeToggle from './components/ThemeToggle'

function App() {
  return (
    <div className="relative min-h-screen bg-gray-400 dark:bg-gray-900 dark:text-gray-100 font-hanken">
      <ThemeToggle />
      <Title />
      <Authentication />
    </div>
  )
}

export default App
