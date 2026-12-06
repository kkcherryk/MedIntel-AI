from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.services.csv_import import (CSVValidationError, get_csv_template,
                                      import_csv, preview_csv)
from app.services.permissions import require_feature

router = APIRouter(prefix="/api/upload", tags=["data-import"],
                    dependencies=[Depends(require_feature("upload"))])

VALID_TYPES = ["patients", "admissions", "blood_inventory", "medicine_inventory", "revenue_transactions"]


@router.get("/template/{dataset_type}")
def download_template(dataset_type: str, user=Depends(get_current_user)):
    if dataset_type not in VALID_TYPES:
        raise HTTPException(400, f"dataset_type must be one of: {', '.join(VALID_TYPES)}")
    try:
        content = get_csv_template(dataset_type)
    except CSVValidationError as e:
        raise HTTPException(400, str(e))
    return PlainTextResponse(content, media_type="text/csv",
                              headers={"Content-Disposition": f"attachment; filename={dataset_type}_template.csv"})


@router.post("/preview/{dataset_type}")
async def preview(dataset_type: str, file: UploadFile = File(...), user=Depends(get_current_user)):
    if dataset_type not in VALID_TYPES:
        raise HTTPException(400, f"dataset_type must be one of: {', '.join(VALID_TYPES)}")
    file_bytes = await file.read()
    try:
        return preview_csv(dataset_type, file_bytes)
    except CSVValidationError as e:
        raise HTTPException(400, str(e))


@router.post("/import/{dataset_type}")
async def do_import(dataset_type: str, mode: str = "replace", file: UploadFile = File(...),
                     db: Session = Depends(get_db), user=Depends(get_current_user)):
    if dataset_type not in VALID_TYPES:
        raise HTTPException(400, f"dataset_type must be one of: {', '.join(VALID_TYPES)}")
    file_bytes = await file.read()
    try:
        return import_csv(db, user.hospital_id, dataset_type, file_bytes, mode)
    except CSVValidationError as e:
        raise HTTPException(400, str(e))