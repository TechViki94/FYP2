import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Register from './Register';
import Login from './Login';
import Main from './Main';
import OTPVerification from './OTPVerification';
import GroupForm from './GroupForm';
import UserProfile from './UserProfile';
import { UserProvider } from './UserContext';
import './style.css'; 
import FilesPage from './FilesPage';
import FileHistory from './FileHistory';
import Transcribe from './Transcribe';
import Notification from './Notification';
import MeetingSummary from './MeetingSummary';
import SummaryList from './SummaryList';
import FullSummary from './FullSummary';  // Import your newly created FullSummary component
import MinutesTemplates from './MinutesTemplates';
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.min"; 
import Summary from './Summary';
import Minutes from './Minutes';

function App() {
    return (
        <UserProvider>
        <Router>
            <Routes>
                <Route path="/register" element={<Register />} />
                <Route path="/login" element={<Login />} />
                <Route path="/main" element={<Main />} />
                <Route path="/" element={<GroupForm />} /> 
                <Route path="/verify-otp" element={<OTPVerification />} />
                <Route path="/GroupForm" element={<GroupForm />} />
                <Route path="/profile" element={<UserProfile />} />
                <Route path="/groups/:groupId/files" element={<FilesPage />} />
                <Route path="/history" element={<FileHistory />} />
                <Route path="/transcribe" element={<Transcribe />} />
                <Route path="/notifications/:userId/" element={<Notification />} />
                <Route path="/MeetingSummary" element={<MeetingSummary />} />
                <Route path="/SummaryList" element={<SummaryList />} />
                <Route path="/template" element={<MinutesTemplates />} />
                <Route path="/Summary" element={<Summary />} />
                <Route path="/minutes/:id" element={<Minutes />} />
                <Route path="/meeting-logs/:file_id" element={<FullSummary />} />
            </Routes>
        </Router>
        </UserProvider>
    );
}

export default App;
