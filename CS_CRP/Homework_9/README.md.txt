# Homework 11 – AI Waste Sorting Assistant

## 1. Project Overview
This project is an AI-powered Waste Sorting Assistant. It uses computer vision to classify waste into three categories:
- Paper
- Plastic
- Other

## 2. Problem Being Solved
People may find it difficult to identify and separate different types of waste. This website helps users identify waste using an image or camera.

## 3. Dataset
The images were collected using the webcam in Google Teachable Machine.

Three classes were created:
- Paper – 50 samples
- Plastic – 50 samples
- Other – 50 samples

## 4. Model Information
- Tool used: Google Teachable Machine
- Model format: TensorFlow.js
- Model location: `static/tm-my-image-model/`
- Model size: [ADD ACTUAL SIZE IN MB]
- Maximum allowed size: 50 MB

## 5. Website Integration
The model is integrated into the existing Homework 9 website.

Users can upload an image or use a camera to receive a prediction.

The model runs directly in the browser using TensorFlow.js. Images are not sent to a prediction server.

## 6. Testing
The model was tested with Paper, Plastic and Other examples. All three categories produced predictions on the live website.

## 7. Limitations
- Predictions may not always be correct.
- Lighting and image quality can affect results.
- Unusual waste objects may be classified incorrectly.
- The model has only three categories.

## 8. AI Tools Used
- Google Teachable Machine – model training.
- Antigravity – website development and integration.
- ChatGPT – guidance, debugging and documentation.

## 9. Conclusion
This project demonstrates how computer vision and AI can help with basic waste identification through a browser-based website.