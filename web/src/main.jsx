import LoadBoundary from './LoadBoundary.jsx';
import React from 'react';
import {createRoot} from 'react-dom/client';
const App = React.lazy(() => import('./App.jsx'));
const PortfolioDemo = React.lazy(() => import('./PortfolioDemo.jsx'));
const TestLab = import.meta.env.DEV && import.meta.env.VITE_ENABLE_TEST_LAB === 'true'
  ? React.lazy(() => import('./TestLab.jsx')) : null;
import './style.css';

const isLocalTestLab=TestLab
 &&new URLSearchParams(window.location.search).get('test-lab')==='1';
createRoot(document.getElementById('root')).render(
 <React.StrictMode><LoadBoundary><React.Suspense fallback={<p role="status">Loading CampusConnect…</p>}>
  {isLocalTestLab?<TestLab/>:new URLSearchParams(location.search).get('demo')==='1'?<PortfolioDemo/>:<App/>}
 </React.Suspense></LoadBoundary></React.StrictMode>
);
