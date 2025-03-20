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
import MeetingDetails from './MeetingDetails';
import MeetingSummary from './MeetingSummary';
import SummaryList from './SummaryList';
import MinutesTemplates from './MinutesTemplate';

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
                <Route path="/meeting-minutes/:id" element={<MeetingDetails />} />
                <Route path="/MeetingSummary" element={<MeetingSummary />} />
                <Route path="/SummaryList" element={<SummaryList />} />
                <Route path="/template" element={<MinutesTemplates />} />
            </Routes>
        </Router>
        </UserProvider>
    );
}

export default App;
