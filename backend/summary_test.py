from flask import Flask, request, jsonify
import os
import google.generativeai as genai
import mysql.connector

app = Flask(__name__)

# Configure Google AI securely
genai.configure(api_key="AIzaSyDgPfeiwOCqlO_bxE4Fmqf0heK9MlMFE_A")
model = genai.GenerativeModel("gemini-1.5-flash")

# Database connection function
def get_db_connection():
    return mysql.connector.connect(
        host="localhost",
        user="root",
        password="",
        database="myapp"
    )

@app.route("/summarize", methods=["POST"])
def summarize_transcription():
    data = request.json
    file_id = data.get("file_id")
    user_id = data.get("user_id")
    selected_template = data.get("template")

    # Validate required input
    if not file_id or not user_id or not selected_template:
        return jsonify({"error": "file_id, user_id, and template are required"}), 400

    try:
        db = get_db_connection()
        cursor = db.cursor()

        # Fetch latest transcription for the given file_id
        cursor.execute("""
            SELECT transcription_data FROM transcription_results
            WHERE id = %s
            ORDER BY created_at DESC
            LIMIT 1;
        """, (file_id,))
        result = cursor.fetchone()

        if not result:
            return jsonify({"error": "No transcription data found"}), 404

        meeting_transcript = result[0]

        # Prepare AI prompt with structured format
        prompt = f"""
        You are an AI assistant that generates well-structured meeting minutes.
        Please summarize the following meeting transcript using the given template:

        ---
        Meeting Transcript:
        {meeting_transcript}
        ---

        Follow this format:
        {selected_template["content"]}

        Capture key points, decisions, and action items accurately.
        """

        # Generate AI response
        response = model.generate_content(prompt)
        minutes_text = response.text

        # Insert summary into meeting_minutes table
        cursor.execute("""
            INSERT INTO meeting_minutes_test (file_id, user_id, summary, raw_text, template_used)
            VALUES (%s, %s, %s, %s, %s)
        """, (file_id, user_id, minutes_text, meeting_transcript, selected_template["content"]))

        db.commit()

        return jsonify({"message": "Summary generated successfully", "summary": minutes_text})

    except Exception as e:
        return jsonify({"error": str(e)}), 500

    finally:
        cursor.close()
        db.close()

if __name__ == "__main__":
    app.run(port=8081, debug=True)
