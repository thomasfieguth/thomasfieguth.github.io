import { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Navbar from './components/layout/Navbar.jsx'
import Footer from './components/layout/Footer.jsx'
import PageMeta from './components/layout/PageMeta.jsx'
import ScrollToHash from './components/layout/ScrollToHash.jsx'
import TractorOverlay from './components/quirks/TractorOverlay.jsx'
import { TractorQuirkProvider } from './context/TractorQuirkContext.jsx'
import Home from './pages/Home.jsx'

// Every other route is code-split into its own chunk — a visitor on "/"
// (the common entry point) never downloads the Experience/Capstone/
// Woodworking/Code/Other page bundles (each with their own project data
// and, for the project pages, the GLTFViewer chunk) until they actually
// navigate there.
const Experience  = lazy(() => import('./pages/Experience.jsx'))
const Capstone    = lazy(() => import('./pages/projects/Capstone.jsx'))
const Woodworking = lazy(() => import('./pages/projects/Woodworking.jsx'))
const Code        = lazy(() => import('./pages/projects/Code.jsx'))
const Other       = lazy(() => import('./pages/projects/Other.jsx'))
const Hobbies     = lazy(() => import('./pages/Hobbies.jsx'))
const NotFound    = lazy(() => import('./pages/NotFound.jsx'))

export default function App() {
  return (
    <TractorQuirkProvider>
      <BrowserRouter>
        <PageMeta />
        <ScrollToHash />
        <Navbar />
        <main>
          <Suspense fallback={null}>
            <Routes>
              <Route path="/"                    element={<Home />} />
              <Route path="/experience/:jobId?"  element={<Experience />} />
              <Route path="/projects"            element={<Navigate to="/projects/capstone" replace />} />
              <Route path="/projects/capstone"   element={<Capstone />} />
              <Route path="/projects/woodworking" element={<Woodworking />} />
              <Route path="/projects/code"       element={<Code />} />
              <Route path="/projects/other"      element={<Other />} />
              <Route path="/hobbies"             element={<Hobbies />} />
              <Route path="*"                    element={<NotFound />} />
            </Routes>
          </Suspense>
        </main>
        <Footer />
        <TractorOverlay />
      </BrowserRouter>
    </TractorQuirkProvider>
  )
}
