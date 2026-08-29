import { MotionConfig } from 'motion/react'
import { Route, BrowserRouter as Router, Routes } from 'react-router-dom'
import { DevStatus } from './components/DevStatus'
import { Marquee } from './components/Marquee'
import { NavBar } from './components/NavBar'
import { AnalysisProvider } from './context/AnalysisContext'
import { AnalyzePage } from './pages/AnalyzePage'
import { AskPage } from './pages/AskPage'
import { DecidePage } from './pages/DecidePage'
import { ExportDecisionPage } from './pages/ExportDecisionPage'
import { HistoryPage } from './pages/HistoryPage'
import { IngestPage } from './pages/IngestPage'
import { RequirementsPage } from './pages/RequirementsPage'

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Router>
        <AnalysisProvider>
          <div className="min-h-screen bg-ink">
            <div className="print:hidden">
              <NavBar />
              <Marquee />
            </div>
            <Routes>
              <Route path="/" element={<IngestPage />} />
              <Route path="/analyze" element={<AnalyzePage />} />
              <Route path="/decide" element={<DecidePage />} />
              <Route path="/decide/export" element={<ExportDecisionPage />} />
              <Route path="/ask" element={<AskPage />} />
              <Route path="/requirements" element={<RequirementsPage />} />
              <Route path="/history" element={<HistoryPage />} />
            </Routes>
            <div className="print:hidden">
              <DevStatus />
            </div>
          </div>
        </AnalysisProvider>
      </Router>
    </MotionConfig>
  )
}

export default App
