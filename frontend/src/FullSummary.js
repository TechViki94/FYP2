import { useParams, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import axios from 'axios';
import { BiBell } from 'react-icons/bi';
import Notification from './Notification';

function FullSummary() {
  const { file_id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [userId, setUserId] = useState('');
  const [name, setName] = useState('');
  const [open, setOpen] = useState(false);

  const handleBack = () => navigate(-1);

  useEffect(() => {
    const storedUserId = sessionStorage.getItem('userId');
    if (storedUserId) {
      setUserId(storedUserId);
    } else {
      window.location.href = '/login';
    }
  }, []);

  useEffect(() => {
    if (userId) {
      const fetchUserData = async () => {
        try {
          const response = await axios.get(`http://localhost:8081/profile?id=${userId}`);
          if (response.data && response.data.name) {
            setName(response.data.name);
          }
        } catch (error) {
          console.error('Error fetching user data:', error);
        }
      };
      fetchUserData();
    }
  }, [userId]);

  useEffect(() => {
    axios.get(`http://localhost:8081/meeting-logs/${file_id}`)
      .then(response => {
        setData(response.data);
      })
      .catch(error => {
        console.error('Error fetching summary:', error);
      });
  }, [file_id]);

  const handleProfileClick = () => navigate('/profile');
  const handleHomepage = () => (window.location.href = '/GroupForm');
  const handleHistory = () => (window.location.href = '/history');
  const handleSummary = () => navigate('/SummaryList');

  const handleTranscribe = () => {
    alert("We apologize for the inconvenience. The transcribe page is currently unavailable.");
    window.history.back();
  };

  const handleLogout = () => {
    const confirmation = window.confirm("Are you sure want to logout?");
    if (confirmation) {
      alert("You will be logged out of your account!");
      sessionStorage.removeItem('userId');
      sessionStorage.removeItem('userEmail');
      window.location.href = '/login';
    }
  };

  const formatSummary = (text) => {
    // Remove all ** and bold the part before colon
    const cleaned = text.replace(/\*\*/g, '');
    const formatted = cleaned.replace(
      /^([^\n:]+?):/gm,
      (match, p1) => `<span style="font-weight: bold; font-size: 1.1rem;">${p1}:</span>`
    );
    return formatted;
  };

  if (!data) return <p>Loading...</p>;

  return (
    <div className='background'>
      <nav className="navbar navbar-expand-lg">
        <div className="container-fluid d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center">
            <button style={{ backgroundColor: 'transparent' }} onClick={handleHomepage} className='logoName'>
              <p className='logo'>E</p>
              <p className='name'>EaseMin</p>
            </button>

            <div style={{ width: '30px' }}></div>
            <button className="btn profile" onClick={handleProfileClick}>{name}</button>
            <button className="btn logout" onClick={handleLogout}>Log Out</button>
          </div>

          <div>
            <button onClick={handleTranscribe} className='funcNav'>Transcribe</button>
            <button onClick={handleSummary} className='funcNav'>Summary</button>
            <button onClick={handleHistory} className='funcNav'>View History</button>
            <button className="notification" onClick={() => setOpen(!open)}>
              <BiBell size={25} />
            </button>
            <Notification userId={userId} open={open} setOpen={setOpen} />
          </div>
        </div>
      </nav>

      <div className='container mt-4'>
  <h2 style={{ textAlign: 'center' }}>Full Meeting Summary</h2>
  <div className='mb-3'>
    <button className='btn logout' onClick={handleBack}>Back</button>
  </div>
  <div style={{ whiteSpace: 'pre-wrap' }} dangerouslySetInnerHTML={{ __html: formatSummary(data.summary) }} />
</div>

    </div>
  );
}

export default FullSummary;
