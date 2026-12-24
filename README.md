# 🚑 ResQRoute AI

<p align="center">
  <strong>Smart Emergency Ambulance Routing and Coordination System</strong>
</p>

<p align="center">
  A simulation-based platform designed to demonstrate intelligent ambulance coordination, driver assignment, and emergency route planning.
</p>

<p align="center">
  <a href="https://resqroute-ai.vercel.app/">🌐 Live Application</a> •
  <a href="https://resqroute-ai-mobile.vercel.app/">📱 Mobile App</a> •
  <a href="https://resqroute-ai-backend.onrender.com/docs">⚙️ API Documentation</a>
</p>

<p align="center">
  <a href="https://resqroute-ai-mobile.vercel.app/install">
    <strong>⬇️ INSTALL RESQROUTE AI MOBILE APP</strong>
  </a>
</p>

---

## 📌 Table of Contents

- [About the Project](#-about-the-project)
- [Problem Statement](#-problem-statement)
- [Project Objectives](#-project-objectives)
- [Application Links](#-application-links)
- [Mobile App Installation](#-mobile-app-installation)
- [Application Preview](#-application-preview)
- [Key Features](#-key-features)
- [Ambulance Assignment Workflow](#-ambulance-assignment-workflow)
- [Technology Stack](#-technology-stack)
- [System Architecture](#-system-architecture)
- [Database](#-database)
- [Project Structure](#-project-structure)
- [Local Setup](#-local-setup)
- [Deployment](#-deployment)
- [Security and Limitations](#-security-and-limitations)
- [Future Enhancements](#-future-enhancements)
- [Project Status](#-project-status)
- [Author](#-author)

---

## 🚑 About the Project

**ResQRoute AI** is a smart ambulance coordination and routing simulation platform developed to demonstrate how technology can support emergency transportation workflows.

The platform brings together emergency request management, ambulance-driver coordination, hospital reference information, GPS-based tracking demonstrations, and route visualization.

It includes separate interfaces for administrators, drivers, and mobile users.

The project is designed as a prototype for demonstrating intelligent emergency coordination concepts. It is not connected to an official emergency dispatch network.

## ⚠️ Problem Statement

Emergency transportation workflows can involve several coordination challenges:

- Identifying available ambulance resources.
- Coordinating drivers and emergency requests.
- Finding suitable hospitals.
- Communicating assignment updates.
- Monitoring ambulance movement.
- Planning routes to destinations.

ResQRoute AI demonstrates a centralized digital platform for exploring how these workflows could be organized and managed.

## 🎯 Project Objectives

- Demonstrate centralized emergency request management.
- Provide an ambulance-driver assignment workflow.
- Support driver-side assignment updates.
- Demonstrate GPS-based location tracking.
- Display routes using interactive maps.
- Maintain hospital reference information.
- Provide desktop and mobile-friendly interfaces.
- Explore intelligent matching and coordination concepts.

## 🔗 Application Links

| Resource | Link |
|---|---|
| Desktop Application | [Open ResQRoute AI](https://resqroute-ai.vercel.app/) |
| Mobile Application | [Open Mobile App](https://resqroute-ai-mobile.vercel.app/) |
| Mobile Installation Page | [Install Mobile App](https://resqroute-ai-mobile.vercel.app/install) |
| Backend API | [Open API](https://resqroute-ai-backend.onrender.com/) |
| API Documentation | [Swagger Documentation](https://resqroute-ai-backend.onrender.com/docs) |
| Driver Management | [Admin Driver Management](https://resqroute-ai.vercel.app/admin/drivers) |
| QR Generator | [Open QR Generator](https://resqroute-ai.vercel.app/qr-generator.html) |
| GitHub Repository | [View Source Code](https://github.com/MohammadBilalShaikh9922/resqroute-ai) |

## 📱 Mobile App Installation

ResQRoute AI provides a dedicated mobile application experience.

Use the installation page to access the mobile app installation instructions.

<p align="center">
  <a href="https://resqroute-ai-mobile.vercel.app/install">
    <strong>⬇️ INSTALL RESQROUTE AI MOBILE APP</strong>
  </a>
</p>

### Android Installation

1. Open the installation page on your Android smartphone.
2. Follow the instructions displayed on the page.
3. If prompted by your browser, select **Install app** or **Add to Home screen**.
4. Complete the installation process.
5. Open ResQRoute AI from your phone's home screen.

**Note:** This is a hosted mobile web/PWA experience, not a separately distributed Android APK. Installation availability depends on browser and device support.

## 📸 Application Preview

The following screenshots show the actual ResQRoute AI application.

### 1. Mobile Application — Homepage

The mobile homepage provides access to emergency resource discovery, nearby services, driver functionality, and the user profile.

<p align="center">
  <img src="docs/images/mobile-homepage.png" alt="ResQRoute AI Mobile Homepage" width="300">
</p>

### 2. Administrator Dashboard — Driver Management

The administrator interface provides driver management functionality, including driver creation and QR-related tools.

<p align="center">
  <img src="docs/images/driver-management.png" alt="ResQRoute AI Driver Management Dashboard" width="850">
</p>

**Screenshot setup:** Upload the two actual screenshots to the repository using these exact paths:

- `docs/images/mobile-homepage.png`
- `docs/images/driver-management.png`

## ✨ Key Features

### 1. Emergency Request Management

- Create and manage emergency requests.
- Display request information.
- Track request assignment status.
- Support request management through the administrator interface.

### 2. Ambulance and Driver Coordination

- Driver management through the administrator dashboard.
- Driver assignment workflow.
- Driver-side assignment acceptance.
- Assignment status updates.
- Ambulance coordination demonstrations.

### 3. Intelligent Driver Matching

The platform demonstrates a weighted driver-matching approach to identify suitable drivers based on configured eligibility and distance criteria.

The matching workflow includes:

- Driver eligibility checks.
- Distance-based matching.
- Top eligible driver selection.
- Configurable matching logic.

### 4. Interactive Map and Route Visualization

- Interactive map interface.
- OpenStreetMap-based map display.
- Route visualization using OSRM.
- Location markers for relevant resources.
- Demonstration of ambulance movement.

### 5. GPS Tracking Demonstration

- Browser/device location access where supported.
- Driver location updates.
- Tracking information for active assignments.
- Movement monitoring demonstration.

### 6. Hospital Reference Information

- Hospital reference entries.
- Hospital location information.
- Hospital discovery demonstration.
- Hospital-related information for coordination workflows.

Hospital capacity information is not connected to a live hospital-management system.

### 7. QR Code Functionality

- QR code generation tools.
- QR-based ambulance vehicle presence verification.
- Driver dashboard scanning functionality for active assignments.

### 8. Mobile-Friendly Interface

- Dedicated mobile application interface.
- Responsive layouts.
- Mobile-friendly navigation.
- Access to supported application features.

### 9. Driver Dashboard

- Driver account access.
- Assignment information.
- Assignment status updates.
- Location tracking demonstration.
- QR-based vehicle presence verification.

### 10. Administrator Dashboard

- Driver management.
- Emergency request management.
- Assignment coordination.
- QR-related administration tools.

## 🔄 Ambulance Assignment Workflow

The application demonstrates the following assignment lifecycle:

```text
Emergency Request Created
          |
          v
Eligible Drivers Identified
          |
          v
Driver Assignment
          |
          v
Driver Accepts Assignment
          |
          v
       En Route
          |
          v
        Arrived
          |
          v
     Transporting
          |
          v
       Completed
```

The workflow is intended to demonstrate how emergency requests and driver assignments can be coordinated through a centralized platform.

## 🛠️ Technology Stack

| Component | Technology |
|---|---|
| Frontend | Next.js |
| UI Library | React |
| Programming Language | TypeScript |
| Backend | Python |
| Backend Framework | FastAPI |
| Database | Neon PostgreSQL |
| Maps | Leaflet |
| Map Data | OpenStreetMap |
| Route Calculation | OSRM |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Database Hosting | Neon |

## 🏗️ System Architecture

```text
             USER / ADMIN / DRIVER
                      |
                      v
             FRONTEND APPLICATION
                Next.js / React
                      |
                      v
                BACKEND API
                   FastAPI
                      |
          +-----------+-----------+
          |           |           |
          v           v           v
       DATABASE     MAP DATA    ROUTING
       Neon DB      OSM         OSRM
          |
          v
    REQUESTS / DRIVERS /
    ASSIGNMENTS / TRACKING
```

The frontend communicates with the backend API, which handles application operations and database interactions.

## 🗄️ Database

The project uses **Neon PostgreSQL** as its database.

The database supports application data such as:

- User and driver information.
- Emergency requests.
- Driver assignments.
- Ambulance-related information.
- Tracking information.
- Hospital reference information.

Database configuration is managed through environment variables.

## 📁 Project Structure

The repository contains separate application components for the frontend and backend.

```text
resqroute-ai/
│
├── frontend/
│   ├── app/
│   ├── components/
│   ├── public/
│   ├── package.json
│   └── ...
│
├── backend/
│   ├── app/
│   ├── requirements.txt
│   └── ...
│
├── docs/
│   └── images/
│       ├── mobile-homepage.png
│       └── driver-management.png
│
└── README.md
```

*The structure above is a simplified overview. Refer to the repository for the complete directory structure.*

## 💻 Local Setup

### Prerequisites

Install the following:

- Node.js
- npm
- Python
- Git
- PostgreSQL-compatible database access

### 1. Clone the Repository

```bash
git clone https://github.com/MohammadBilalShaikh9922/resqroute-ai.git
```

```bash
cd resqroute-ai
```

### 2. Frontend Setup

Navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Configure the required environment variables using your local environment configuration.

Start the development server:

```bash
npm run dev
```

### 3. Backend Setup

Open another terminal and navigate to the backend directory:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate it on Windows:

```bash
venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure the required backend environment variables.

Start the FastAPI server using the project's configured application entry point.

The API documentation is generally available at:

```text
http://localhost:8000/docs
```

**Important:** Use the actual environment variable names and application entry point defined in the repository. Do not commit secret keys or database credentials.

## ☁️ Deployment

The deployed project uses the following services:

| Component | Platform |
|---|---|
| Desktop Frontend | Vercel |
| Mobile Frontend | Vercel |
| Backend API | Render |
| Database | Neon PostgreSQL |

The application is available through the links listed in the [Application Links](#-application-links) section.

## 🔐 Security and Limitations

ResQRoute AI is a **simulation prototype** developed for educational, demonstration, and project-development purposes.

Please keep the following limitations in mind:

- It is not an official emergency dispatch service.
- It does not dispatch real ambulances.
- Hospital capacity information is not live or verified in real time.
- GPS tracking depends on supported devices, browser permissions, and network availability.
- Route estimates are demonstrations and are not guaranteed to reflect real-time traffic.
- It does not provide guaranteed live ambulance GPS tracking.
- It is not integrated with official emergency service networks.
- Application availability depends on the hosting services and network connectivity.

**Do not use this prototype for real-life emergency decisions or emergency dispatch. Contact the appropriate official emergency services when assistance is required.**

## 🚀 Future Enhancements

Potential future improvements include:

- More advanced ambulance matching algorithms.
- Improved real-time location synchronization.
- Live traffic-aware routing integration.
- Verified hospital availability integrations.
- Enhanced mobile experience.
- Additional analytics and reporting.
- Improved notification workflows.
- Integration with authorized emergency service infrastructure, subject to appropriate approvals.

## 📊 Project Status

**Project Type:** Full-stack simulation prototype

**Development Focus:** Smart ambulance coordination, driver assignment, route visualization, and mobile accessibility.

**Current Deployment:** Frontend and backend hosted online.

## 👨‍💻 Author

**Mohammad Bilal Shaikh**

B.E. Computer Engineering  
Marathwada Mitramandal Institute of Technology, Pune

- GitHub: [MohammadBilalShaikh9922](https://github.com/MohammadBilalShaikh9922)
- LinkedIn: [Mohammad Bilal Shaikh](https://www.linkedin.com/in/mohammad-bilal-shaikh-2a73b3327/)
- Email: [bilalshaikh1339@gmail.com](mailto:bilalshaikh1339@gmail.com)

---

<p align="center">
  <strong>ResQRoute AI 🚑</strong>
  <br>
  Demonstrating smarter ambulance coordination through technology.
</p>
