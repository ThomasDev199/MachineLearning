# Vision Studio

Interfaz React para detectar rostros en imágenes y en video en vivo, usando un backend HTTP.

## Iniciar el backend

En una terminal de PowerShell:

```powershell
cd "C:\Users\Aprendiz\Documents\MachineLearning\ml_models\computer_vision\backend"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

La API queda disponible en `http://localhost:8000`; su documentación interactiva está en `http://localhost:8000/docs` y el estado en `http://localhost:8000/health`.

## Iniciar el frontend

Abre una segunda terminal de PowerShell:

```powershell
cd "C:\Users\Aprendiz\Documents\MachineLearning\ml_models\computer_vision"
npm install
npm run dev
```

Si todavía no existe `.env`, créalo con `Copy-Item .env.example .env`. La app normalmente se abre en `http://localhost:5173`.

Configura `.env` con la URL real del backend y sus rutas:

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_IMAGE_ENDPOINT=/api/detect/image
VITE_FRAME_ENDPOINT=/api/detect/frame
```

La carga envía `multipart/form-data` con el archivo bajo el campo `file`. La cámara captura un fotograma JPEG aproximadamente cada 900 ms y lo envía de la misma forma al endpoint de fotogramas. La respuesta debe ser JSON; el contador reconoce `count`, `faces` o `detections`. Para superponer cajas en la imagen, puede devolver `faces` con `x`, `y`, `width` y `height` expresados como porcentajes, además de `image_url`, `annotated_image` o `result_image` con la imagen procesada.

La API de este proyecto incluye `GET /health`, `POST /api/detect/image` y `POST /api/detect/frame`. Los dos endpoints POST aceptan `multipart/form-data` con el archivo bajo el campo `file`. Devuelven `count`, `faces`, `width` y `height`; el análisis de imagen también devuelve `annotated_image` como una URL de datos JPEG. Las cajas de `faces` usan porcentajes del ancho y alto de la imagen.
