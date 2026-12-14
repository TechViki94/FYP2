import React, { useState, useEffect } from "react";
import { useNavigate } from 'react-router-dom';
import axios from "axios";

const Summary = () => {
  // Existing state variables
  const [fileId, setFileId] = useState("");
  const [fileName, setFileName] = useState(""); 
  const [files, setFiles] = useState([]);
  const [output, setOutput] = useState("");
  const [userId, setUserId] = useState(null);
  const [notification, setNotification] = useState("");
  const [userName, setUserName] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [expandedTemplates, setExpandedTemplates] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  

  useEffect(() => {
    const storedUserId = sessionStorage.getItem("userId");
    if (storedUserId) {
      setUserId(storedUserId);
      fetchFiles(storedUserId);
      fetchUserData(storedUserId);
    } else {
      setNotification("User not logged in.");
      window.location.href = "/login";
    }

    const storedTemplate = sessionStorage.getItem("selectedTemplate");
    if (storedTemplate) {
      setSelectedTemplate(JSON.parse(storedTemplate));
    }

    fetchTemplates();
  }, []);

  const fetchFiles = async (userId) => {
    try {
      const response = await axios.get(`http://localhost:8081/get-files?user_id=${userId}`);
      setFiles(response.data);
    } catch (error) {
      console.error("Error fetching files:", error);
    }
  };

  const fetchUserData = async (userId) => {
    try {
      const response = await axios.get(`http://localhost:8081/profile?id=${userId}`);
      if (response.data?.name) {
        setUserName(response.data.name);
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
    }
  };

  const fetchTemplates = async () => {
    try {
      const response = await axios.get("http://localhost:8081/templates");
      setTemplates(response.data);
    } catch (error) {
      console.error("Error fetching templates:", error);
    }
  };

  const toggleExpand = (id) => {
    setExpandedTemplates((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleSelectTemplate = (template) => {
    setSelectedTemplate(template);
    sessionStorage.setItem("selectedTemplate", JSON.stringify(template));
  };

  const formatTemplateContent = (content) => {
    // Replace **text** with <strong>text</strong> (bold)
    let formattedContent = content.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      
    return formattedContent;
  };

  const runPythonScript = async () => {
    if (!fileId || !selectedTemplate) {
      setOutput("Please select both a file and a template.");
      return;
    }

    setIsLoading(true); // Start loading indicator

    try {
      const response = await axios.post("http://localhost:8081/summarize", {
        file_id: fileId,
        user_id: userId,
        template_id: selectedTemplate.id,
      });

      const meetingLogId = response.data.meetingLogId; // Get the id from the response

      alert("Summary generated successfully!");
      window.location.href = `/minutes/${meetingLogId}`; // Redirect using the meetingLogId

    } catch (error) {
      console.error("Error executing script:", error);
      setOutput(`Error: ${error.message}`);
    } finally {
      setIsLoading(false); // End loading indicator
    }
  };

  const handleBack = () => {
    navigate(-1); // Go back to the previous page
  };

  return (
    <div className='background'>
      <div className="container ">
        <br></br>
        <button onClick={handleBack} className="button">
              &lt; Back
          </button>
        <h1 className="mb-4 text-center">Meeting Summary Generator</h1>

        {notification && (
          <div className="alert alert-warning">{notification}</div>
        )}

        {/* Template Selection */}
        <div className="mb-3">
          <label><strong>Select a Template:</strong></label>
          <div className="row">
            {templates.map((template) => (
              <div key={template.id} className="col-md-4 mb-3">
                <div className={`card ${selectedTemplate?.id === template.id ? 'border-primary' : ''}`}>
                  <div className="card-body">
                    <h5 className="card-title">{template.title}</h5>
                    <button
                      className="btn template btn-sm"
                      onClick={() => handleSelectTemplate(template)}
                    >
                      Select
                    </button>
                    &nbsp; &nbsp;
                    <button
                      className="btn btn-link btn-sm link"
                      onClick={() => toggleExpand(template.id)}
                    >
                      {expandedTemplates[template.id] ? "Hide" : "View Details"}
                    </button>

                    {expandedTemplates[template.id] && (
                      <pre className="bg-light p-2 mt-2" 
                          dangerouslySetInnerHTML={{ __html: formatTemplateContent(template.content) }} />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* File Selection */}
        <div className="mb-3">
          <label><strong>Select a File:</strong></label>
          <select
            className="form-select"
            value={fileId}
            onChange={(e) => setFileId(e.target.value)}
          >
            <option value="">-- Select File --</option>
            {files.map((file) => (
              <option key={file.id} value={file.id}>
                {file.name.replace(/^\d+-/, '')}
              </option>
            ))}
          </select>
        </div>

        {selectedTemplate && (
          <div className="mb-3">
            <strong>Selected Template:</strong><br />
            Selected Template: {selectedTemplate.title}
          </div>
        )}

        {/* Action Button */}
        <button
          className="btn w-100"
          onClick={runPythonScript}
          disabled={!selectedTemplate || !fileId || isLoading}
          style={{ backgroundColor: "#6144f5", color:"white", borderColor:"#5235e4"}}
        >
          {isLoading ? "Generating..." : "Generate Minutes"}
        </button>

        {/* Output Summary */}
        {output && (
          <div className="mt-4">
            <h5>Generated Summary:</h5>
            <pre className="bg-light p-3">{output}</pre>
          </div>
        )}
      </div>
    </div>
  );
};

export default Summary;
