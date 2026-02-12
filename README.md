# Plagiarism Detection System

A comprehensive source code plagiarism detection system that compares code files on three levels: Token, AST (Abstract Syntax Tree), and CFG (Control Flow Graph).

## Tech Stack

- **Backend:** NestJS with Hexagonal Architecture (Clean Architecture)
- **Database:** PostgreSQL with TypeORM
- **Frontend:** Next.js with Tailwind CSS
- **DevOps:** Docker & Docker Compose

## Project Structure

```
.
├── backend/                 # NestJS Backend Application
│   ├── src/
│   │   ├── domain/         # Domain Layer (Entities, Repository Ports)
│   │   │   ├── entities/
│   │   │   └── repositories/
│   │   ├── application/    # Application Layer (Use Cases, DTOs)
│   │   │   ├── dtos/
│   │   │   └── use-cases/
│   │   ├── infrastructure/ # Infrastructure Layer (Adapters)
│   │   │   └── adapters/
│   │   │       ├── controllers/
│   │   │       └── repositories/
│   │   └── modules/
│   ├── Dockerfile
│   └── package.json
├── frontend/               # Next.js Frontend Application
│   ├── src/
│   ├── Dockerfile
│   └── package.json
└── docker-compose.yml      # Docker Compose Configuration
```

## Hexagonal Architecture

The backend follows **Hexagonal Architecture (Ports and Adapters)**:

### Domain Layer (`src/domain/`)
- **Entities:** Pure business objects (Submission, AnalysisResult)
- **Repository Ports:** Interfaces defining contract for data access
- No dependencies on external frameworks

### Application Layer (`src/application/`)
- **Use Cases:** Business logic and orchestration
- **DTOs:** Data transfer objects for API contracts
- Depends only on Domain layer

### Infrastructure Layer (`src/infrastructure/`)
- **Controllers:** HTTP request handlers (REST API)
- **Repositories:** TypeORM implementations of repository ports
- **Database Configuration:** PostgreSQL connection setup
- Contains all external dependencies

## Domain Entities

### Submission
```typescript
{
  id: string;
  filename: string;
  codeContent: string;  // stored as 'content' in DB
  language: string;
  createdAt: Date;
  updatedAt: Date;
}
```

### AnalysisResult
```typescript
{
  id: string;
  submissionId1: string;
  submissionId2: string;
  status: AnalysisStatus;  // PENDING, PROCESSING, COMPLETED, FAILED
  similarityScores: SimilarityScore[];  // Token, AST, CFG scores
  overallSimilarity: number;
  createdAt: Date;
  completedAt?: Date;
  errorMessage?: string;
}
```

## Getting Started

### Prerequisites
- Docker and Docker Compose
- Node.js 20+ (for local development)

### Quick Start with Docker

1. **Clone the repository:**
```bash
git clone <repository-url>
cd plagiarism-detection-system
```

2. **Start all services:**
```bash
docker-compose up -d
```

This will start:
- **PostgreSQL** on port 5432 (User: admin, Pass: admin, DB: plagiarism_db)
- **Backend API** on port 3001
- **Frontend** on port 3000

3. **Access the applications:**
- Frontend: http://localhost:3000
- Backend API: http://localhost:3001
- API Documentation: http://localhost:3001/api (if Swagger is configured)

### Local Development

#### Backend
```bash
cd backend
npm install
npm run start:dev
```

#### Frontend
```bash
cd frontend
npm install
npm run dev
```

## API Endpoints

### Submissions
- `GET /submissions` - Get all submissions
- `GET /submissions/:id` - Get submission by ID
- `POST /submissions` - Create new submission
- `PUT /submissions/:id` - Update submission
- `DELETE /submissions/:id` - Delete submission

### Analysis
- `POST /analysis/compare` - Compare two submissions
- `GET /analysis/results` - Get all analysis results
- `GET /analysis/results/:id` - Get analysis result by ID
- `GET /analysis/history/:submissionId` - Get comparison history for a submission

## Database Configuration

### Environment Variables (Backend)
```env
DB_HOST=localhost        # Use 'postgres' when running in Docker
DB_PORT=5432
DB_USERNAME=admin
DB_PASSWORD=admin
DB_NAME=plagiarism_db
DB_SYNC=true             # Auto-create tables (disable in production)
DB_LOGGING=false
PORT=3001
NODE_ENV=development
```

### Docker Services

#### PostgreSQL
- **Image:** postgres:15-alpine
- **Container Name:** plagiarism_db
- **Port:** 5432
- **Credentials:** admin/admin
- **Database:** plagiarism_db
- **Volume:** postgres_data (persistent storage)

#### Backend
- **Port:** 3001
- **Depends On:** PostgreSQL (healthcheck)
- **Environment:** Production mode in Docker
- **Hot Reload:** Enabled for development

#### Frontend
- **Port:** 3000
- **Depends On:** Backend
- **API URL:** http://localhost:3001

## Similarity Detection Levels

1. **Token Level:** Compares tokenized source code sequences
2. **AST Level:** Compares Abstract Syntax Tree structures
3. **CFG Level:** Compares Control Flow Graphs

Each level provides a similarity score (0-100) and detailed comparison metrics.

## Development Workflow

### Adding a New Feature

1. **Domain Layer:**
   - Define/update entities in `src/domain/entities/`
   - Add repository interfaces in `src/domain/repositories/`

2. **Application Layer:**
   - Create DTOs in `src/application/dtos/`
   - Implement use cases in `src/application/use-cases/`

3. **Infrastructure Layer:**
   - Create/update TypeORM entities if needed
   - Implement repository adapters
   - Add controllers for HTTP endpoints

4. **Wire Everything:**
   - Update module configuration
   - Register providers and controllers

### Testing

```bash
# Backend tests
cd backend
npm run test
npm run test:e2e

# Frontend tests
cd frontend
npm run test
```

## Docker Commands

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop all services
docker-compose down

# Stop and remove volumes (⚠️ deletes database data)
docker-compose down -v

# Rebuild images
docker-compose up -d --build

# Access PostgreSQL CLI
docker-compose exec postgres psql -U admin -d plagiarism_db
```

## Contributing

1. Follow the hexagonal architecture pattern
2. Keep domain layer pure (no external dependencies)
3. Write tests for use cases
4. Use dependency injection via NestJS
5. Follow existing code style and naming conventions

## License

ISC
