import { MotionConfig } from 'motion/react'
import { Route, BrowserRouter as Router, Routes } from 'react-router-dom'
import { DevStatus } from './components/DevStatus'
import { Marquee } from './components/Marquee'
import { NavBar } from './components/NavBar'
import { AnalyzePage } from './pages/AnalyzePage'
import { AskPage } from './pages/AskPage'
import { DecidePage } from './pages/DecidePage'
import { IngestPage } from './pages/IngestPage'

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Router>
        <div className="min-h-screen bg-ink">
          <NavBar />
          <Marquee />
          <Routes>
            <Route path="/" element={<IngestPage />} />
            <Route path="/analyze" element={<AnalyzePage />} />
            <Route path="/decide" element={<DecidePage />} />
            <Route path="/ask" element={<AskPage />} />
          </Routes>
          <DevStatus />
        </div>
      </Router>
    </MotionConfig>
  )
}

export default App
