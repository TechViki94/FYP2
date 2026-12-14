import { useState, useEffect, useCallback } from "react";
import axios from "axios";

const MinutesTemplates = ({ onSelectTemplate }) => {
  const [templates, setTemplates] = useState([]);
  const [expandedTemplates, setExpandedTemplates] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    axios
      .get("http://localhost:8081/templates")
      .then((response) => {
        setTemplates(response.data);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching templates:", err);
        setError("Failed to load templates");
        setLoading(false);
      });
  }, []);

  const toggleExpand = useCallback((id) => {
    setExpandedTemplates((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  }, []);

  const handleSelectTemplate = async (template) => {
    sessionStorage.setItem("selectedTemplate", JSON.stringify(template)); // Store selection
    onSelectTemplate(template); // Notify parent component
  
    // Get the file_id (you might be storing it somewhere)
    const fileId = sessionStorage.getItem("file_id") || "1"; // Example: Retrieve file_id
  
    try {
      const response = await fetch("http://localhost:8081/summarize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ template, file_id: fileId }),
      });
  
      const data = await response.json();
      console.log("Summary received:", data);
    } catch (error) {
      console.error("Error sending template:", error);
    }
  };
  

  return (
    <div className="p-4">
      <h2 className="mb-4 text-lg font-bold">Select a Meeting Template</h2>

      {loading && <p>Loading templates...</p>}
      {error && (
        <p className="text-red-500">
          {error}{" "}
          <button onClick={() => window.location.reload()} className="text-blue-500 underline">
            Retry
          </button>
        </p>
      )}

      <div className="row">
        {templates.map((template) => (
          <div key={template.id} className="col-12 col-sm-6 col-lg-4 mb-3">
            <div className="card shadow-sm">
              <div className="card-body">
                <h5 className="card-title">{template.title}</h5>
                <button className="btn btn-primary me-2" onClick={() => handleSelectTemplate(template)}>
                  Select
                </button>
                <button
                  className="btn btn-link p-0"
                  onClick={() => toggleExpand(template.id)}
                  aria-expanded={expandedTemplates[template.id]}
                >
                  {expandedTemplates[template.id] ? "Show Less" : "View All"}
                </button>

                {expandedTemplates[template.id] && (
                  <div className="mt-2 p-2 border bg-light">
                    <pre className="text-dark">{template.content}</pre>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default MinutesTemplates;
