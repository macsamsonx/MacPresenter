import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { WorkspaceShell } from '@/ui/layout/WorkspaceShell';
import { AudienceDisplayPage } from '@/ui/audience/AudienceDisplayPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<WorkspaceShell />} />
        <Route path="/output" element={<AudienceDisplayPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
