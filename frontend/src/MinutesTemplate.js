import { useState, useEffect } from "react";
import axios from "axios";

const MeetingTemplates = () => {
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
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

  return (
    <div className="p-2">
      <h2 className="mb-4">Select a Meeting Template</h2>

      {loading && <p>Loading templates...</p>}
      {error && <p className="text-red-500">{error}</p>}

      <div className="grid grid-cols-3 gap-4">
        {templates.map((template) => (
          <button
            key={template.id}
            className="border rounded-lg p-2 shadow-md"
            onClick={() => setSelectedTemplate(template)}
          >
            <h3 className="small">{template.title}</h3>
          </button>
        ))}
      </div>

      {selectedTemplate && (
        <div className="mt-6 p-4 border rounded-lg shadow-md bg-gray-50">
          <h3 className="text-xl font-bold">{selectedTemplate.title}</h3>
          <pre className="mt-2 text-gray-700">{selectedTemplate.content}</pre>
        </div>
      )}
    </div>
  );
};

export default MeetingTemplates;


// import { useState, useEffect } from "react";
// import axios from "axios";

// const MeetingTemplates = () => {
//   const [templates, setTemplates] = useState([]);
//   const [expandedTemplates, setExpandedTemplates] = useState({}); // Track expanded states
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState(null);

//   useEffect(() => {
//     axios
//       .get("http://localhost:8081/templates")
//       .then((response) => {
//         setTemplates(response.data);
//         setLoading(false);
//       })
//       .catch((err) => {
//         console.error("Error fetching templates:", err);
//         setError("Failed to load templates");
//         setLoading(false);
//       });
//   }, []);

//   const toggleExpand = (id) => {
//     setExpandedTemplates((prev) => ({
//       ...prev,
//       [id]: !prev[id], // Toggle the specific template's expansion
//     }));
//   };

//   return (
//     <div className="p-2">
//       <h2 className="mb-4">Select a Meeting Template</h2>

//       {loading && <p>Loading templates...</p>}
//       {error && <p className="text-red-500">{error}</p>}

//       <div className="grid grid-cols-3 gap-4">
//         {templates.map((template) => (
//           <div key={template.id} className="border rounded-lg p-4 shadow-md">
//             {/* Toggle Expand Button */}
//             <button
//               className=""
//               onClick={() => toggleExpand(template.id)}
//             >
//               {expandedTemplates[template.id] ? "Show Less" : "View All"}
//             </button>

//             {/* Template Title */}
//             <button
//               className="border rounded-lg p-2 shadow-md"
//               onClick={() => toggleExpand(template.id)}
//             >
//               <h3 className="small">{template.title}</h3>
//             </button>

//             {/* Expanded Content (only for the selected template) */}
//             {expandedTemplates[template.id] && (
//               <div className="mt-2 p-2 border rounded-lg bg-gray-50">
//                 <pre className="text-gray-700">{template.content}</pre>
//               </div>
//             )}
//           </div>
//         ))}
//       </div>
//     </div>
//   );
// };

// export default MeetingTemplates;
