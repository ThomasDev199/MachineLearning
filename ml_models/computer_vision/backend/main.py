from __future__ import annotations

import base64
import os
from pathlib import Path

import cv2
import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware


ROOT = Path(__file__).resolve().parents[1]
CASCADE_PATH = ROOT / "haarcascade_frontalface_default.xml"
MAX_UPLOAD_BYTES = 20 * 1024 * 1024
SUPPORTED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
SUPPORTED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}

face_cascade = cv2.CascadeClassifier(str(CASCADE_PATH))
if face_cascade.empty():
    raise RuntimeError(f"No se pudo cargar el clasificador Haar: {CASCADE_PATH}")

app = FastAPI(title="Vision Studio API", version="1.0.0")
allowed_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv(
        "CORS_ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


async def read_image(file: UploadFile) -> np.ndarray:
    extension = Path(file.filename or "").suffix.lower()
    content_type = (file.content_type or "").lower().split(";")[0].strip()
    if extension not in SUPPORTED_EXTENSIONS and content_type not in SUPPORTED_CONTENT_TYPES:
        raise HTTPException(
            status_code=415,
            detail="Formato no compatible. Sube una imagen JPG, PNG o WEBP.",
        )

    # La extensión o el MIME identifican el tipo esperado; OpenCV valida el contenido real.
    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if not content:
        raise HTTPException(status_code=400, detail="El archivo está vacío.")
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="La imagen supera el límite de 20 MB.")

    image = cv2.imdecode(np.frombuffer(content, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise HTTPException(
            status_code=400,
            detail="No se pudo abrir el archivo como imagen. Verifica que no esté dañado y que sea JPG, PNG o WEBP.",
        )
    return image


def detect_faces(image: np.ndarray) -> dict:
    height, width = image.shape[:2]
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    boxes = face_cascade.detectMultiScale(
        gray,
        scaleFactor=1.1,
        minNeighbors=5,
        minSize=(40, 40),
    )

    faces = []
    annotated = image.copy()
    for x, y, face_width, face_height in boxes:
        cv2.rectangle(
            annotated,
            (int(x), int(y)),
            (int(x + face_width), int(y + face_height)),
            (0, 255, 0),
            2,
        )
        faces.append(
            {
                "x": round(float(x) / width * 100, 2),
                "y": round(float(y) / height * 100, 2),
                "width": round(float(face_width) / width * 100, 2),
                "height": round(float(face_height) / height * 100, 2),
            }
        )

    success, encoded = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 88])
    if not success:
        raise HTTPException(status_code=500, detail="No se pudo codificar el resultado.")
    image_data = base64.b64encode(encoded.tobytes()).decode("ascii")

    return {
        "count": len(faces),
        "faces": faces,
        "width": width,
        "height": height,
        "annotated_image": f"data:image/jpeg;base64,{image_data}",
    }


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "model": "Haar cascade"}


@app.post("/api/detect/image")
async def detect_image(file: UploadFile = File(...)) -> dict:
    image = await read_image(file)
    return detect_faces(image)


@app.post("/api/detect/frame")
async def detect_frame(file: UploadFile = File(...)) -> dict:
    image = await read_image(file)
    result = detect_faces(image)
    # Los fotogramas solo necesitan el conteo y las cajas; evita enviar una imagen grande cada vez.
    result.pop("annotated_image", None)
    return result
