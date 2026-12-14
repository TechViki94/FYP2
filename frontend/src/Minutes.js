import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useParams, useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { Modal, Button } from 'react-bootstrap';
import remarkGfm from 'remark-gfm';
import { Packer, Document, Paragraph, TextRun, HeadingLevel } from 'docx';
import { saveAs } from 'file-saver';

const Minutes = () => {
  const { id } = useParams();
  const [minute, setMinute] = useState(null);
  const [error, setError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editableMinute, setEditableMinute] = useState({});
  const [showDropdown, setShowDropdown] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchMinute = async () => {
      try {
        const response = await fetch(`http://localhost:8081/minutes/${id}`);
        if (!response.ok) throw new Error(`Error ${response.status}: ${response.statusText}`);
        const data = await response.json();
        setMinute(data);
      } catch (err) {
        setError(err.message);
      }
    };

    fetchMinute();
  }, [id]);

  const summary = minute?.summary || 'No summary provided';

  const handleBack = () => navigate(-1);

  const handleEdit = () => {
    if (!minute) return;
    setEditableMinute({ ...minute });
    setIsEditing(true);
    setIsModalOpen(true);
  };
  const handleCancelEdit = () => {
    setIsEditing(false);
    setIsModalOpen(false);
  };
  const handleChange = (e) => {
    const { name, value } = e.target;
    setEditableMinute(prev => ({
      ...prev,
      [name]: value
    }));
  };
  const handleSaveChanges = async () => {
    try {
      const response = await axios.put(
        `http://localhost:8081/minutes/${id}`,
        editableMinute,
        { headers: { 'Content-Type': 'application/json' } }
      );
      setMinute(response.data.data);
      alert("Meeting updated successfully!");
      setIsEditing(false);
      setIsModalOpen(false);
      window.location.reload();
    } catch (err) {
      console.error('❌ Save failed:', err);
      alert(`Update failed: ${err.response?.data?.error || err.message}`);
    }
  };

  const handleDownloadTxt = () => {
    const fileName = `${id}_summary.txt`;
    const content = `=================================
MEETING SUMMARY
=================================
${summary}
`;
    const blob = new Blob([content], { type: 'text/plain' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    link.click();
  };

  const handleDownloadDocx = () => {
    const doc = new Document({
      sections: [
        {
          children: [
            new Paragraph({
              children: [new TextRun("Meeting Summary")],
              alignment: "center",
              heading: HeadingLevel.HEADING_1,
            }),
            new Paragraph(""),
            ...parseMarkdownToDocx(summary),
          ],
        },
      ],
    });

    Packer.toBlob(doc).then((blob) => {
      saveAs(blob, `${id}_summary.docx`);
    });
  };

  const parseMarkdownToDocx = (markdown) => {
    const lines = markdown.split("\n");
    return lines.map((line) => {
      if (line.includes("**")) {
        const boldTextMatch = line.match(/\*\*(.*?)\*\*/);
        if (boldTextMatch) {
          const boldText = boldTextMatch[1];
          const restOfText = line.replace(boldTextMatch[0], '').trim();
          return new Paragraph({
            children: [
              new TextRun({ text: boldText, bold: true, color: "#5235e4" }),
              new TextRun({ text: restOfText }),
            ],
          });
        }
      }
      if (line.startsWith("* ")) {
        return new Paragraph({
          children: [new TextRun(line.replace("* ", "").trim())],
          bullet: { type: "unordered" },
        });
      }
      return new Paragraph({ children: [new TextRun(line)] });
    });
  };

  const handleSendEmail = async () => {
    const email = prompt("Enter recipient email address:");
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!email || !emailPattern.test(email)) {
      alert("❌ Invalid email format.");
      return;
    }

    const doc = new Document({
      sections: [{
        children: [
          new Paragraph({ text: "Meeting Summary", heading: HeadingLevel.HEADING_1, alignment: "center" }),
          new Paragraph(""),
          ...parseMarkdownToDocx(summary),
        ],
      }],
    });

    const blob = await Packer.toBlob(doc);
    const file = new File([blob], `${id}_summary.docx`, {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    const formData = new FormData();
    formData.append('file', file);
    formData.append('email', email);

    try {
      const response = await fetch('http://localhost:8081/send-email', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();
      if (response.ok) {
        alert("✅ Email sent successfully!");
      } else {
        alert(`❌ Failed to send email: ${result.message}`);
      }
    } catch (err) {
      alert("❌ Error sending email: " + err.message);
    }
  };

  const handleApproval = async (approve) => {
    let adminComments = null;
    if (!approve) {
      adminComments = prompt("Please provide a reason for rejection:");
      if (!adminComments) {
        alert("❌ Rejection reason is required.");
        return;
      }
    }
  
    try {
      const updatedStatus = approve ? 'approved' : 'rejected';
      const response = await axios.put(
        `http://localhost:8081/minutes/${id}/approved`,
        {
          status: updatedStatus,
          admin_comments: adminComments,
          user_role: 'admin'
        },
        { headers: { 'Content-Type': 'application/json' } }
      );
  
      if (response.status === 200) {
        setMinute(prev => ({ ...prev, status: updatedStatus }));
        alert(`✅ Meeting ${updatedStatus} successfully!`);
      } else {
        throw new Error(`Failed to update status: ${response.data.error}`);
      }
    } catch (err) {
      console.error('Approval failed:', err);
      alert(`Approval failed: ${err.response?.data?.error || err.message}`);
    }
  };
  

  if (error) return <div className="text-red-500">Error: {error}</div>;
  if (!minute) return <div>Loading...</div>;

  return (
    <div className="background">
      <div className="container mx-auto p-4">
        <button onClick={handleBack} className="button">&lt; Back</button>
        <h2 className="text-xl font-bold mb-4 text-center">Meeting Minute Details</h2>

        {/* Card with text + buttons on top */}
        <div className="border border-white p-4 pt-2 rounded">
          <div className="flex justify-between items-start pb-2 gap-4">
            {/* Summary text on the left side */}
            <div className="flex-1 markdown-content">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {summary || 'No summary available'}
              </ReactMarkdown>
            </div>

            {/* Buttons (Edit and Download) on the right side */}
            <div className="flex flex-col items-end gap-2 ml-auto">
              {/* Edit Button */}
              {minute?.status !== 'approved' && minute?.status !== 'rejected' && (
                <button
                  className="px-4 py-2 bg-green-600 text-white font-semibold rounded-md hover:bg-green-700 transition"
                  onClick={handleEdit}
                >
                  Edit
                </button>
              )}

              {/* Download Button with Dropdown */}
              <div className="relative">
                <button
                  onClick={() => setShowDropdown(!showDropdown)}
                  className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-md hover:bg-blue-700 transition"
                >
                  Download ▼
                </button>
                {showDropdown && (
                  <ul className="absolute right-0 mt-2 w-48 bg-white border border-gray-300 rounded-md shadow-md z-10">
                    <li>
                      <button
                        onClick={() => { setShowDropdown(false); handleDownloadTxt(); }}
                        className="block w-full text-left px-4 py-2 hover:bg-gray-100"
                      >
                        Download as TXT
                      </button>
                    </li>
                    <li>
                      <button
                        onClick={() => { setShowDropdown(false); handleDownloadDocx(); }}
                        className="block w-full text-left px-4 py-2 hover:bg-gray-100"
                      >
                        Download as DOCX
                      </button>
                    </li>
                    <li>
                      <button
                        onClick={() => { setShowDropdown(false); handleSendEmail(); }}
                        className="block w-full text-left px-4 py-2 hover:bg-gray-100"
                      >
                        Share via Email
                      </button>
                    </li>
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Approval Buttons at Bottom Center */}
        <div className="text-center pt-5">
          <button className="btn btn-success mr-2" onClick={() => handleApproval(true)}>Approve</button>
          <button className="btn btn-danger" onClick={() => handleApproval(false)}>Reject</button>
        </div>

        {/* Edit Modal */}
        <Modal show={isModalOpen} onHide={handleCancelEdit}>
          <Modal.Header closeButton>
            <Modal.Title>Edit Meeting Minute</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <div className="form-group">
              <label htmlFor="summary">Summary</label>
              <textarea
                id="summary"
                name="summary"
                value={editableMinute?.summary || ''}
                onChange={handleChange}
                className="form-control"
                rows={5}
                required
              />
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={handleCancelEdit}>Close</Button>
            <Button
              variant="primary"
              onClick={handleSaveChanges}
              disabled={!editableMinute?.summary}
            >
              Save Changes
            </Button>
          </Modal.Footer>
        </Modal>
      </div>
    </div>
  );
};

export default Minutes;