import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import Home from './pages/Home'
import UploadScan from './pages/UploadScan'
import AnalysisWorkspace from './pages/AnalysisWorkspace'
import LiveDashboard from './pages/LiveDashboard'
import ForensicReport from './pages/ForensicReport'
import APIPanel from './pages/APIPanel'

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <main>
          <Routes>
            <Route path="/"                      element={<Home />} />
            <Route path="/upload"                element={<UploadScan />} />
            <Route path="/analysis/:taskId"      element={<AnalysisWorkspace />} />
            <Route path="/dashboard"             element={<LiveDashboard />} />
            <Route path="/report/:taskId"        element={<ForensicReport />} />
            <Route path="/api-docs"              element={<APIPanel />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
