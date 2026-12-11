import { Link, Route, Routes } from 'react-router-dom';
import Shell from './components/Shell.jsx';
import MapPage from './pages/MapPage.jsx';
import ServicesPage from './pages/ServicesPage.jsx';
import ServiceDetailPage from './pages/ServiceDetailPage.jsx';
import ReadinessPage from './pages/ReadinessPage.jsx';

function NotFoundPage() {
  return (
    <div className="page">
      <div className="empty-state">
        <h1>This stop is not on the map</h1>
        <p>
          The page you asked for does not exist. <Link to="/">Back to the network map</Link>
        </p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<MapPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/services/:slug" element={<ServiceDetailPage />} />
        <Route path="/readiness" element={<ReadinessPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Shell>
  );
}
