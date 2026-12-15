# Node.js Backend Learning Project

A production-oriented REST API built with Node.js and Express, using PostgreSQL, Redis, JWT authentication, server-side sessions, background jobs, and Docker.

## Features

- **REST API:** Built with Express.js.
- **Database:** PostgreSQL with Neon.
- **Authentication:** JWT access tokens and server-side sessions.
- **Authorization:** Protected routes and role-based access.
- **Security:** Helmet, input validation, secure session cookies, and rate limiting.
- **Caching:** Redis caching with cache invalidation and PostgreSQL fallback.
- **Concurrency:** Distributed locking and safe database transactions.
- **Background Jobs:** BullMQ and Redis-based email queue.
- **API Documentation:** Swagger UI.
- **Health Checks:** Application and dependency readiness endpoints.
- **Logging:** Structured logging with Pino.
- **Testing:** Jest and Supertest.
- **Containerization:** Docker and Docker Compose with health checks and non-root execution.

## Tech Stack

| Technology      | Purpose                        |
| --------------- | ------------------------------ |
| Node.js         | JavaScript runtime             |
| Express.js      | Web framework                  |
| PostgreSQL      | Relational database            |
| Neon            | Managed PostgreSQL             |
| Redis           | Cache and queue infrastructure |
| BullMQ          | Background job processing      |
| JWT             | Token-based authentication     |
| Express Session | Server-side sessions           |
| Jest            | Testing                        |
| Supertest       | HTTP integration testing       |
| Swagger         | API documentation              |
| Docker          | Application containerization   |

## Requirements

- Node.js 26
- npm
- PostgreSQL / Neon account
- Redis instance
- Docker Desktop (for containerized execution)

## Environment Variables

Create a `.env.local` file in the project root:

```env
DATABASE_URL=your_postgresql_connection_string
REDIS_URL=redis://your_redis_connection
SESSION_SECRET=your_session_secret
JWT_SECRET=your_jwt_secret
```

Never commit `.env.local` or expose real credentials.

## Local Development

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

The API runs on:

```text
http://localhost:3000
```

## Docker Setup

Make sure Docker Desktop is running.

Build and start the application:

```bash
docker compose up -d --build
```

Check container status:

```bash
docker compose ps
```

View application logs:

```bash
docker compose logs -f api
```

Stop the application:

```bash
docker compose down
```

Docker Compose loads environment variables from `.env.local` at runtime.

The container runs as a non-root `node` user and includes an application health check.

## API Documentation

Swagger UI:

```text
http://localhost:3000/api-docs
```

## Health Checks

Application liveness:

```http
GET /health/live
```

Dependency readiness:

```http
GET /health/ready
```

The readiness endpoint checks PostgreSQL and Redis connectivity.

## Testing

Run the test suite:

```bash
npm test
```

For sequential test execution:

```bash
npm test -- --runInBand
```

## Project Goals

This project is designed as a practical Node.js backend learning project and a reusable foundation for building larger backend systems.

It focuses on:

- Clean backend architecture.
- Database consistency and transactions.
- Authentication and authorization.
- Security and reliability.
- Caching and performance.
- Background processing.
- Automated testing.
- Containerization and production readiness.

## License

ISC
