from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import os
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
import uuid
from datetime import datetime

load_dotenv()

app = FastAPI(title="Kindergarten Interview Prep API")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# MongoDB connection
mongo_url = os.environ.get('MONGO_URL')
if not mongo_url:
    raise ValueError("MONGO_URL environment variable is not set")

client = AsyncIOMotorClient(mongo_url)
db = client.kindergarten_prep

# Pydantic models
class Question(BaseModel):
    id: Optional[str] = None
    text: str
    category: str  # "basic" or "custom"
    type: str  # "name", "color", "number", "shape", "personal"
    is_preloaded: bool = False
    created_at: Optional[datetime] = None

class AudioData(BaseModel):
    question_id: str
    audio_type: str  # "question" or "answer"
    audio_blob: str  # base64 encoded audio

class PracticeSession(BaseModel):
    id: Optional[str] = None
    selected_questions: List[str]  # list of question IDs
    created_at: Optional[datetime] = None
    completed: bool = False

# Preloaded questions
PRELOADED_QUESTIONS = [
    # Name questions
    {"text": "What is your name?", "category": "basic", "type": "name"},
    {"text": "Can you spell your name?", "category": "basic", "type": "name"},
    {"text": "What is your full name?", "category": "basic", "type": "name"},
    
    # Color questions  
    {"text": "What color is this apple?", "category": "basic", "type": "color"},
    {"text": "Can you name three colors?", "category": "basic", "type": "color"},
    {"text": "What is your favorite color?", "category": "basic", "type": "color"},
    {"text": "What color do you get when you mix red and yellow?", "category": "basic", "type": "color"},
    {"text": "Point to something blue in this room", "category": "basic", "type": "color"},
    {"text": "What color is the sun?", "category": "basic", "type": "color"},
    {"text": "What color is grass?", "category": "basic", "type": "color"},
    
    # Number questions
    {"text": "How old are you?", "category": "basic", "type": "number"},
    {"text": "Can you count from 1 to 10?", "category": "basic", "type": "number"},
    {"text": "How many fingers do you have?", "category": "basic", "type": "number"},
    {"text": "What comes after the number 5?", "category": "basic", "type": "number"},
    {"text": "Can you count backwards from 5?", "category": "basic", "type": "number"},
    {"text": "How many eyes do you have?", "category": "basic", "type": "number"},
    {"text": "What number comes before 3?", "category": "basic", "type": "number"},
    {"text": "Can you show me 4 fingers?", "category": "basic", "type": "number"},
    
    # Shape questions
    {"text": "What shape is a ball?", "category": "basic", "type": "shape"},
    {"text": "Can you draw a circle?", "category": "basic", "type": "shape"},
    {"text": "How many sides does a triangle have?", "category": "basic", "type": "shape"},
    {"text": "What shape has four equal sides?", "category": "basic", "type": "shape"},
    {"text": "Can you point to something round?", "category": "basic", "type": "shape"},
    {"text": "What shape is a window?", "category": "basic", "type": "shape"},
    {"text": "Draw a square for me", "category": "basic", "type": "shape"},
    
    # Additional basic questions
    {"text": "What sound does a dog make?", "category": "basic", "type": "general"},
    {"text": "What do you like to play?", "category": "basic", "type": "general"},
    {"text": "Can you hop on one foot?", "category": "basic", "type": "general"},
    {"text": "What is your favorite food?", "category": "basic", "type": "general"},
    {"text": "Can you clap your hands?", "category": "basic", "type": "general"},
    {"text": "What sound does a cat make?", "category": "basic", "type": "general"},
    {"text": "Can you touch your nose?", "category": "basic", "type": "general"},
    {"text": "What do you do when you're happy?", "category": "basic", "type": "general"},
    {"text": "Can you say the alphabet?", "category": "basic", "type": "general"},
    {"text": "What season comes after winter?", "category": "basic", "type": "general"},
    {"text": "What do you use to brush your teeth?", "category": "basic", "type": "general"},
    {"text": "Can you name a farm animal?", "category": "basic", "type": "general"},
    {"text": "What do you wear on your feet?", "category": "basic", "type": "general"},
    {"text": "What comes out when it rains?", "category": "basic", "type": "general"},
    {"text": "Can you tell me a story about your favorite toy?", "category": "basic", "type": "general"},
    {"text": "What do you say when someone gives you something?", "category": "basic", "type": "general"}
]

@app.on_event("startup")
async def startup():
    # Initialize preloaded questions if they don't exist
    existing_count = await db.questions.count_documents({"is_preloaded": True})
    if existing_count == 0:
        questions_to_insert = []
        for q_data in PRELOADED_QUESTIONS:
            question = {
                "id": str(uuid.uuid4()),
                "text": q_data["text"],
                "category": q_data["category"],
                "type": q_data["type"],
                "is_preloaded": True,
                "created_at": datetime.utcnow()
            }
            questions_to_insert.append(question)
        
        await db.questions.insert_many(questions_to_insert)
        print(f"Inserted {len(questions_to_insert)} preloaded questions")

# API endpoints
@app.get("/api/questions")
async def get_questions():
    """Get all questions (preloaded + custom)"""
    questions = []
    async for question in db.questions.find():
        question["_id"] = str(question["_id"])
        questions.append(question)
    return questions

@app.get("/api/questions/preloaded")
async def get_preloaded_questions():
    """Get only preloaded questions"""
    questions = []
    async for question in db.questions.find({"is_preloaded": True}):
        question["_id"] = str(question["_id"])
        questions.append(question)
    return questions

@app.post("/api/questions")
async def create_question(question: Question):
    """Create a new custom question"""
    question_data = {
        "id": str(uuid.uuid4()),
        "text": question.text,
        "category": "custom",
        "type": question.type,
        "is_preloaded": False,
        "created_at": datetime.utcnow()
    }
    
    result = await db.questions.insert_one(question_data)
    question_data["_id"] = str(result.inserted_id)
    return question_data

@app.delete("/api/questions/{question_id}")
async def delete_question(question_id: str):
    """Delete a custom question (cannot delete preloaded questions)"""
    question = await db.questions.find_one({"id": question_id})
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    
    if question.get("is_preloaded", False):
        raise HTTPException(status_code=400, detail="Cannot delete preloaded questions")
    
    result = await db.questions.delete_one({"id": question_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Question not found")
    
    return {"message": "Question deleted successfully"}

@app.post("/api/practice-session")
async def create_practice_session(session: PracticeSession):
    """Create a new practice session with selected questions"""
    if len(session.selected_questions) != 15:
        raise HTTPException(status_code=400, detail="Must select exactly 15 questions")
    
    session_data = {
        "id": str(uuid.uuid4()),
        "selected_questions": session.selected_questions,
        "created_at": datetime.utcnow(),
        "completed": False
    }
    
    result = await db.practice_sessions.insert_one(session_data)
    session_data["_id"] = str(result.inserted_id)
    return session_data

@app.get("/api/practice-sessions")
async def get_practice_sessions():
    """Get all practice sessions"""
    sessions = []
    async for session in db.practice_sessions.find().sort("created_at", -1):
        session["_id"] = str(session["_id"])
        sessions.append(session)
    return sessions

@app.get("/api/practice-session/{session_id}")
async def get_practice_session(session_id: str):
    """Get a specific practice session with its questions"""
    session = await db.practice_sessions.find_one({"id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Practice session not found")
    
    # Get the questions for this session
    questions = []
    for q_id in session["selected_questions"]:
        question = await db.questions.find_one({"id": q_id})
        if question:
            question["_id"] = str(question["_id"])
            questions.append(question)
    
    session["_id"] = str(session["_id"])
    session["questions"] = questions
    return session

@app.put("/api/practice-session/{session_id}/complete")
async def complete_practice_session(session_id: str):
    """Mark a practice session as completed"""
    result = await db.practice_sessions.update_one(
        {"id": session_id},
        {"$set": {"completed": True}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Practice session not found")
    
    return {"message": "Practice session marked as completed"}

@app.get("/")
async def root():
    return {"message": "Kindergarten Interview Prep API is running!"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)