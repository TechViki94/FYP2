import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useParams, useNavigate } from 'react-router-dom'; 
import { Button, Modal } from 'react-bootstrap';
import { Document, Packer, Paragraph, TextRun, AlignmentType } from "docx";
import { saveAs } from "file-saver";

const MeetingDetail = () => {
    const { id } = useParams();
    const [meeting, setMeeting] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalDataType, setModalDataType] = useState('');
    const [tempInputValue, setTempInputValue] = useState('');
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);

    const toggleMenu = () => {
        setMenuOpen(!menuOpen);
    };

    useEffect(() => {
        axios.get(`http://localhost:8081/meeting-minutes/${id}`)
            .then(response => {
                setMeeting(response.data);
                setLoading(false);
            })
            .catch(err => {
                setError('Meeting minute not found.');
                setLoading(false);
            });
    }, [id]);

    const openModal = (type) => {
        setModalDataType(type);
        setTempInputValue('');  // Reset tempInputValue whenever modal is opened
        setIsModalOpen(true);
    };

    const fetchMeeting = () => {
        axios.get(`http://localhost:8081/meeting-minutes/${id}`)
            .then(response => {
                setMeeting(response.data);
            })
            .catch(err => {
                console.error("Failed to fetch updated meeting:", err);
            });
    };
    
    const handleSaveData = (value) => {
        let updatedMeeting = { ...meeting };
    
        if (modalDataType === 'attendees') {
            updatedMeeting.attendees = value;
        } else if (modalDataType === 'date') {
            updatedMeeting.date = value;
        }
    
        axios.put(`http://localhost:8081/meeting-minutes/${id}`, updatedMeeting)
            .then(() => {
                setIsModalOpen(false);
                fetchMeeting();  // ✅ Fetch updated data immediately after save
            })
            .catch(err => {
                console.error("Error updating meeting:", err.response?.data || err.message);
                setError('Failed to save meeting minute data.');
            });
    };        

    const formatText = (text) => {
        return text
            .replace(/\*\*/g, '')  // Remove **
            .replace(/\*/g, '');   // Remove *
    };

    const getAttendees = (attendees) => {
        if (!attendees || attendees.includes('[') && attendees.includes(']')) {
            return (
                <button
                    onClick={() => openModal('attendees')}
                    className="text-blue-500 underline"
                >
                    Please enter the attendees for this meeting.
                </button>
            );
        }
        return formatText(attendees) || "Attendees not provided.";
    };
    
    const getDate = (date) => {
        if (!date || date.includes('[') && date.includes(']')) {
            return (
                <button
                    onClick={() => openModal('date')}
                    className="text-blue-500 underline"
                >
                    Please enter the date for this meeting.
                </button>
            );
        }
        return formatText(date) || "Date not provided.";
    };

    if (loading) {
        return <p>Loading meeting minute details...</p>;
    }

    if (error) {
        return <p className="text-red-500">{error}</p>;
    }

    // Destructure the meeting data
    const {
        date,
        attendees,
        goals,
        key_points,
        milestones,
        tasks,
        actions,
        next_meeting
    } = meeting;

    const removeBlankLines = (text) => {        
        if (!text || typeof text !== 'string') return []; // Ensure text is a string
        return text.split("*")
            .map(line => line.trim()) // Trim any extra spaces
            .filter(line => line !== ""); // Remove empty strings
    };

    const handleBack = () => {
        navigate(-1); // Go back to the previous page
    };

    const handleDownloadTxt = () => {
        const fileName = `${id}_${date}.txt`;
        const content = `==========================
MEETING SUMMARY
==========================
Date: ${date || "[Insert Date of Meeting]"}
Attendees: ${attendees || "[List of Attendees - This information is missing from the provided transcript]"}

==========================
PROJECT GOAL
==========================
${goals || "No project goal recorded"}

==========================
KEY DISCUSSION POINTS
==========================
${removeBlankLines(key_points).map((point) => `- ${point}`).join('\n') || "- No key discussion points recorded."}

==========================
KEY MILESTONES
==========================
${removeBlankLines(milestones).map((m) => `- ${m}`).join('\n') || "- No milestones noted."}

==========================
TASK ALLOCATION
==========================
${removeBlankLines(tasks).map((t) => `- ${t}`).join('\n') || "- No tasks assigned."}

==========================
ACTIONS ITEMS
==========================
${removeBlankLines(actions).map((a) => `- ${a}`).join('\n') || "- No actions recorded."}

==========================
NEXT MEETING
==========================
${next_meeting || "[Date/Time - To be scheduled]"}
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
                        // Title - Bold Only (Not Centered)
                        new Paragraph({
                            children: [
                                new TextRun({
                                    text: "Meeting Summary",
                                    bold: true,
                                    size: 32,
                                    color: "#5235e4", // Dark blue
                                }),
                            ],
                        }),
                        new Paragraph(""), // Spacer                    
                        new Paragraph({
                            children: [
                                new TextRun({
                                    text: "Meeting Date: ",
                                    bold: true,
                                    size: 24,
                                    color: "#5235e4",
                                }),
                                new TextRun({
                                    text: date,
                                    size: 22,
                                }),
                            ],
                        }),
                        new Paragraph({
                            children: [
                                new TextRun({
                                    text: "Attendees: ",
                                    bold: true,
                                    size: 24,
                                    color: "#5235e4",
                                }),
                                new TextRun({
                                    text: attendees,
                                    size: 22,
                                }),
                            ],
                        }),
                        new Paragraph(""), // Spacer

                        // Goals Section
                        new Paragraph({
                            children: [
                                new TextRun({
                                    text: "Project Goals:",
                                    bold: true,
                                    size: 24,
                                    color: "#5235e4",
                                }),
                            ],
                        }),
                        ...removeBlankLines(goals).map(goal =>
                            new Paragraph({
                                children: [new TextRun(`• ${goal}`)],
                                spacing: { before: 100, after: 100 },
                            })
                        ),

                        new Paragraph(""), // Spacer

                        // Key Points
                        new Paragraph({
                            children: [
                                new TextRun({
                                    text: "Key Discussion Points:",
                                    bold: true,
                                    size: 24,
                                    color: "#5235e4",
                                }),
                            ],
                        }),
                        ...removeBlankLines(key_points).map(point =>
                            new Paragraph({
                                children: [new TextRun(`• ${point}`)],
                                spacing: { before: 100, after: 100 },
                            })
                        ),

                        new Paragraph(""), // Spacer

                        // Milestones
                        new Paragraph({
                            children: [
                                new TextRun({
                                    text: "Key Milestones:",
                                    bold: true,
                                    size: 24,
                                    color: "#5235e4",
                                }),
                            ],
                        }),
                        ...removeBlankLines(milestones).map(milestone =>
                            new Paragraph({
                                children: [new TextRun(`• ${milestone}`)],
                                spacing: { before: 100, after: 100 },
                            })
                        ),

                        new Paragraph(""), // Spacer

                        // Tasks
                        new Paragraph({
                            children: [
                                new TextRun({
                                    text: "Task Allocation:",
                                    bold: true,
                                    size: 24,
                                    color: "#5235e4",
                                }),
                            ],
                        }),
                        ...removeBlankLines(tasks).map(task =>
                            new Paragraph({
                                children: [new TextRun(`• ${task}`)],
                                spacing: { before: 100, after: 100 },
                            })
                        ),

                        new Paragraph(""), // Spacer

                        // Actions
                        new Paragraph({
                            children: [
                                new TextRun({
                                    text: "Action Items:",
                                    bold: true,
                                    size: 24,
                                    color: "#5235e4",
                                }),
                            ],
                        }),
                        ...removeBlankLines(actions).map(action =>
                            new Paragraph({
                                children: [new TextRun(`• ${action}`)],
                                spacing: { before: 100, after: 100 },
                            })
                        ),

                        new Paragraph(""), // Spacer

                        // Next Meeting
                        new Paragraph({
                            children: [
                                new TextRun({
                                    text: "Next Meeting:",
                                    bold: true,
                                    size: 24,
                                    color: "#5235e4",
                                }),
                            ],
                        }),
                        new Paragraph({
                            children: [new TextRun(next_meeting || "Not scheduled yet.")],
                            spacing: { before: 100, after: 100 },
                        }),
                    ],
                },
            ],
        });

        Packer.toBlob(doc).then((blob) => {
            saveAs(blob, `${id}_${date}.docx`);
        });
    };

    
    return (
        <div className='background'>
            <div className="container mx-auto p-4">
                <button onClick={handleBack} className="button">
                    &lt; Back
                </button>
                <h2 className="text-xl font-bold mb-4" style={{textAlign:"center"}}>Meeting Minute Details</h2>
                
                <div className="border border-white p-4 pt-2 rounded">
                    <div className='dropdown' style={{ display: "flex", justifyContent: "flex-end", paddingBottom: "10px", marginTop:"0px" }}>
                        <button data-bs-toggle="dropdown" 
                            className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-md"
                        >
                            Download ▼
                        </button>
                        <ul className="dropdown-menu" >
                            <li>
                                <button className="dropdown-item" onClick={handleDownloadTxt}>
                                    Download as TXT file 
                                </button>
                            </li>
                            <li>
                                <button className="dropdown-item" onClick={handleDownloadDocx}>
                                    Download as Docx file 
                                </button>
                            </li>
                        </ul>
                    </div>

                    <p><strong>Date:</strong> {getDate(date)}</p>
                    <p><strong>Attendees:</strong> {getAttendees(attendees)}</p>
                    <p><strong>Project Goal:</strong> {formatText(goals)}</p>

                    <p className="font-semibold mt-4"><strong>Key Discussion Points:</strong>
                        <ul className="list-disc pl-5">
                            {key_points ? removeBlankLines(key_points).map((point, idx) => 
                                <li key={idx}>{point}</li>
                            ) : null}
                        </ul>
                    </p>

                    <p className="font-semibold mt-4"><strong>Key Milestones:</strong>
                        <ul className="list-disc pl-5">
                            {milestones ? removeBlankLines(milestones).map((milestone, idx) => 
                                <li key={idx}>{milestone}</li>
                            ) : null}
                        </ul>
                    </p>

                    <p className="font-semibold mt-4"><strong>Task Allocation:</strong>
                        <ul className="list-disc pl-5">
                            {tasks ? removeBlankLines(tasks).map((task, idx) => 
                                <li key={idx}>{task}</li>
                            ) : null}
                        </ul>
                    </p>

                    <p className="font-semibold mt-4"><strong>Action Items:</strong>
                        <ul className="list-disc pl-5">
                            {actions ? removeBlankLines(actions).map((action, idx) => 
                                <li key={idx}>{action}</li>
                            ) : null}
                        </ul>
                    </p>

                    <p><strong>Next Meeting:</strong> {next_meeting || "[Date/Time - To be scheduled]"}</p>
                </div>

                {/* Modal for data entry */}
                <Modal show={isModalOpen} onHide={() => setIsModalOpen(false)}>
                    <Modal.Header closeButton>
                        <Modal.Title>Update {modalDataType}</Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                        <input 
                            type="text" 
                            value={tempInputValue}
                            onChange={(e) => setTempInputValue(e.target.value)}
                            className="form-control"
                            placeholder={`Enter ${modalDataType}`}
                        />
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
                            Close
                        </Button>
                        <Button 
                            variant="primary" 
                            onClick={() => handleSaveData(tempInputValue)}
                        >
                            Save Changes
                        </Button>
                    </Modal.Footer>
                </Modal>
            </div>
        </div>
    );
};

export default MeetingDetail;
