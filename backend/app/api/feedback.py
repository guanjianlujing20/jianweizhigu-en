"""反馈 API"""
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.database import get_db

router = APIRouter(prefix="/api/v1", tags=["feedback"])


class FeedbackCreate(BaseModel):
    content: str = Field(..., max_length=5000)
    contact: str = Field("", max_length=128)


@router.post("/feedback")
def submit_feedback(fb: FeedbackCreate, db: Session = Depends(get_db)):
    if not fb.content.strip():
        return {"status": "error", "message": "反馈内容不能为空"}
    db.execute(
        text("INSERT INTO feedbacks (content, contact) VALUES (:content, :contact)"),
        {"content": fb.content.strip(), "contact": fb.contact.strip()},
    )
    db.commit()
    return {"status": "ok", "message": "感谢你的反馈！"}
