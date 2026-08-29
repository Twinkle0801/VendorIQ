import { Route, BrowserRouter as Router, Routes } from 'react-router-dom'
import { BackendStatus } from './components/BackendStatus'
import { NavBar } from './components/NavBar'
import { ChatPage } from './pages/ChatPage'
import { DashboardPage } from './pages/DashboardPage'
import { UploadRequirementsPage } from './pages/UploadRequirementsPage'

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-slate-50">
        <NavBar />
        <div className="mx-auto flex max-w-6xl justify-end px-6 pt-3">
          <BackendStatus />
        </div>
        <Routes>
          <Route path="/" element={<UploadRequirementsPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/chat" element={<ChatPage />} />
        </Routes>
      </div>
    </Router>
  )
}

export default App
