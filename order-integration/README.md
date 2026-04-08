# Order Integration

Spring Boot application for posting Macy's fulfillment orders to Oracle database and TIBCO EMS. Provides both a web UI (Thymeleaf + htmx) and REST API for single and batch order submission.

---

## Architecture

<!-- TODO: Add architecture diagram (Excalidraw or image) -->
<!-- Diagram should show: CSV/Form → Spring Boot → XML Generation → Oracle DB + TIBCO EMS → WMS -->
![img_1.png](img_1.png)

---

## Project Structure

```
order-integration/
├── src/main/java/com/macys/mst/orderintegration/
│   ├── OrderIntegrationApplication.java   # Entry point (@SpringBootApplication)
│   ├── config/
│   │   ├── EnvironmentConfig.java         # Typed config record (DB, EMS, SSL)
│   │   └── EnvironmentConfigLoader.java   # Loads JSON env files
│   ├── core/
│   │   ├── CsvParser.java                 # CSV → OrderRequest objects
│   │   ├── OrderIdGenerator.java          # Sequential order ID generation
│   │   ├── JmsHeaderBuilder.java          # JMS headers from XML templates
│   │   └── XmlTemplateEngine.java         # DOM-based XML generation
│   ├── domain/
│   │   ├── OrderRequest.java              # Order input record
│   │   ├── OrderType.java                 # Enum: CO, HAF, CDP, TRU
│   │   ├── OrderResult.java               # Submission result
│   │   ├── OrderItem.java                 # UPC + quantity
│   │   ├── ShippingAddress.java
│   │   └── WmsInventoryItem.java
│   ├── db/
│   │   ├── DbConnectionManager.java       # HikariCP pool cache
│   │   ├── WmsOrderRepository.java        # Oracle queries (inventory, orders)
│   │   └── LocalDbInitializer.java        # H2 schema init for local dev
│   ├── jms/
│   │   ├── JmsPublisher.java              # Publishes to TIBCO EMS topic/queue
│   │   ├── EmsConnectionFactory.java      # SSL-secured EMS connections
│   │   └── JmsPublishException.java
│   ├── service/
│   │   └── OrderSubmissionService.java    # Orchestrator: parse → XML → publish
│   └── web/
│       ├── OrderController.java           # Web form endpoints
│       └── OrderApiController.java        # REST API endpoints
├── src/main/resources/
│   ├── application.yml                    # Default config
│   ├── application-local.yml              # Local profile (H2, no JMS)
│   ├── environments/                      # 14 environment JSON configs
│   ├── xml-templates/                     # Order XML templates (CO, HAF, CDP, TRU, ...)
│   ├── local/
│   │   ├── schema-local.sql               # H2 schema (Oracle mode)
│   │   └── data-local.sql                 # Seed data
│   └── templates/                         # Thymeleaf HTML templates
├── src/test/
│   ├── java/                              # Unit + integration tests
│   └── resources/
│       ├── test-csv/sample-orders.csv
│       └── golden-xml/                    # Expected XML for assertion
├── lib/
│   └── tibjms.jar                         # TIBCO EMS 8.0.0 (local dependency)
├── certs/                                 # SSL/TLS certificates for EMS
│   ├── WMSESSNP.P12                       # Client identity (PKCS12)
│   ├── MacysRootCA.pem                    # Root CA
│   ├── MSTEnterpriseCA01.pem              # Intermediate CA
│   └── MSTROOTCA.pem                      # Alt root CA
├── generated/                             # Runtime output: generated order XMLs
├── pom.xml
├── mvnw / mvnw.cmd                        # Maven wrapper (3.9.9)
└── README.md
```

---

## Prerequisites

- **Java 21** (JDK)
- **Maven 3.9+** (or use the included `mvnw` wrapper)
- **TIBCO EMS JAR** — must be installed manually (see below)

### Installing the TIBCO EMS Dependency

The `tibjms.jar` is not available in public Maven repositories. It must be installed to your local Maven repository manually:

```bash
mvn install:install-file \
  -Dfile=lib/tibjms.jar \
  -DgroupId=com.tibco \
  -DartifactId=tibjms \
  -Dversion=8.0.0 \
  -Dpackaging=jar
```

Or using the Maven wrapper:

```bash
./mvnw install:install-file \
  -Dfile=lib/tibjms.jar \
  -DgroupId=com.tibco \
  -DartifactId=tibjms \
  -Dversion=8.0.0 \
  -Dpackaging=jar
```

> This only needs to be done once per machine. The JAR is stored in `~/.m2/repository/com/tibco/tibjms/8.0.0/`.

---

## Quick Start

### 1. Install TIBCO dependency (first time only)

```bash
cd order-integration
./mvnw install:install-file \
  -Dfile=lib/tibjms.jar \
  -DgroupId=com.tibco \
  -DartifactId=tibjms \
  -Dversion=8.0.0 \
  -Dpackaging=jar
```

### 2. Build the project

```bash
./mvnw clean package
```

### 3. Run locally (H2, no JMS)

```bash
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

The app starts at **http://localhost:8080**.

### 4. Run with full connectivity (Oracle + TIBCO EMS)

```bash
./mvnw spring-boot:run
```

> Requires network access to Oracle DB and TIBCO EMS servers. Environment is selected in the UI.

---

## Commands Reference

| Command                                                                                | Description                                                       |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `./mvnw clean package`                                                                 | Build JAR (output: `target/order-integration-1.0.0-SNAPSHOT.jar`) |
| `./mvnw clean test`                                                                    | Run unit tests                                                    |
| `./mvnw clean verify`                                                                  | Run unit + integration tests                                      |
| `./mvnw spring-boot:run`                                                               | Run with default profile (JMS enabled)                            |
| `./mvnw spring-boot:run -Dspring-boot.run.profiles=local`                              | Run with local profile (H2, no JMS)                               |
| `java -jar target/order-integration-1.0.0-SNAPSHOT.jar`                                | Run the built JAR                                                 |
| `java -jar target/order-integration-1.0.0-SNAPSHOT.jar --spring.profiles.active=local` | Run JAR with local profile                                        |

### Windows

Replace `./mvnw` with `mvnw.cmd` in all commands above.

---

## Environment Configuration

### How Environments Work

Each environment is a JSON file in `src/main/resources/environments/`. The application loads the selected environment at runtime based on the user's choice in the UI.

### Available Environments

| Environment | DB             | JMS       | Notes                               |
| ----------- | -------------- | --------- | ----------------------------------- |
| `LOCAL`     | H2 (in-memory) | Disabled  | Local development, no external deps |
| `INT`       | Oracle         | TIBCO EMS | Integration testing                 |
| `UAT`       | Oracle         | TIBCO EMS | User acceptance testing             |
| `UAT_OCI`   | Oracle Cloud   | TIBCO EMS | UAT on OCI                          |
| `APP02`     | Oracle         | TIBCO EMS | Application server 02               |
| `App02_OCI` | Oracle Cloud   | TIBCO EMS | APP02 on OCI                        |
| `APP04`     | Oracle         | TIBCO EMS | Application server 04               |
| `APP06`     | Oracle         | TIBCO EMS | Application server 06               |
| `APP08`     | Oracle         | TIBCO EMS | Application server 08               |
| `APP09`     | Oracle         | TIBCO EMS | Application server 09               |
| `App09_OCI` | Oracle Cloud   | TIBCO EMS | APP09 on OCI                        |
| `APP10`     | Oracle         | TIBCO EMS | Application server 10               |
| `App10_OCI` | Oracle Cloud   | TIBCO EMS | APP10 on OCI                        |
| `STRESS`    | Oracle         | TIBCO EMS | Stress testing                      |
| `STROCI`    | Oracle Cloud   | TIBCO EMS | Stress on OCI                       |

### Environment JSON Structure

```json
{
  "dbUrl": "jdbc:oracle:thin:@//hostname:1521/DB_NAME",
  "dbUser": "username",
  "dbPass": "<base64-encoded>",
  "queueName": "M.D2C.WMMB.ORDER.OSM.EVENT.RECEIVE",
  "topicName": "",
  "serverUrl": "ssl://tibenp10.federated.fds:7375",
  "emsUser": "admd2cwms",
  "emsPass": "<base64-encoded>",
  "sslIdentity": "./certs/WMSESSNP.P12",
  "sslTrustedCertificate": "./certs/MacysRootCA.pem",
  "sslPassword": "<base64-encoded>",
  "fillLocationNbr": "6057"
}
```

- All passwords are **Base64-encoded** (decoded at runtime)
- Either `topicName` or `queueName` must be set (not both)
- `_OCI` suffix files target Oracle Cloud Infrastructure endpoints

---

## Order Types

| Type | Shipment Prefix | ID Length | Template | Description                |
| ---- | --------------- | --------- | -------- | -------------------------- |
| CO   | `F`             | 9 digits  | CO.xml   | Standard Commerce Order    |
| HAF  | `FH`            | 8 digits  | HAF.xml  | Home Appliance Fulfillment |
| CDP  | `FD`            | 8 digits  | CDP.xml  | Custom/CDP                 |
| TRU  | `FO`            | 8 digits  | TRU.xml  | TRU                        |

Fulfillment number format: `{prefix}{orderId}` (e.g., `F624368122` for CO)

---

## CSV Input Format

```csv
routAtt,Street(line1),city,state,zipCode,orderType,expectedShipDate,estArrivalDate,upcQty
2RNH,,Kailua,HI,96734,CO,,,194145406640:1
3RNH,,FAIRBANKS,AK,99701,CO,,,194145406640:1;194145406640:2
```

| Field              | Required | Description                                             |
| ------------------ | -------- | ------------------------------------------------------- |
| `routAtt`          | Yes      | 4-char routing attribute — one order per unique value   |
| `Street(line1)`    | No       | Street address                                          |
| `city`             | Yes      | City                                                    |
| `state`            | Yes      | 2-letter state code                                     |
| `zipCode`          | Yes      | ZIP code                                                |
| `orderType`        | Yes      | `CO`, `HAF`, `CDP`, or `TRU`                            |
| `expectedShipDate` | No       | Expected ship date                                      |
| `estArrivalDate`   | No       | Estimated arrival date                                  |
| `upcQty`           | Yes      | `UPC:qty` pairs, semicolon-separated for multiple items |

---

## Web UI & API Endpoints

### Web UI

| Method | Endpoint                | Description                                               |
| ------ | ----------------------- | --------------------------------------------------------- |
| GET    | `/`                     | Order form (environment picker, manual entry, CSV upload) |
| POST   | `/orders/submit-csv`    | Submit orders from CSV file                               |
| POST   | `/orders/submit-manual` | Submit single manual order                                |

### REST API

| Method | Endpoint            | Description                        |
| ------ | ------------------- | ---------------------------------- |
| POST   | `/api/orders`       | Submit orders (CSV or manual list) |
| GET    | `/api/environments` | List available environment names   |

---

## Application Properties

### Default (`application.yml`)

```yaml
server.port: 8080
spring.thymeleaf.cache: false
spring.servlet.multipart.max-file-size: 10MB
order-integration.generated-dir: ./generated
order-integration.environments-dir: classpath:environments
order-integration.xml-templates-dir: classpath:xml-templates
order-integration.jms.enabled: true
```

### Local Profile (`application-local.yml`)

```yaml
spring.h2.console.enabled: true
spring.h2.console.path: /h2-console
logging.level.com.macys.mst.orderintegration: DEBUG
order-integration.jms.enabled: false
```

Access H2 console at http://localhost:8080/h2-console when running with local profile.

---

## SSL/TLS Certificates

Located in `./certs/`:

| File                    | Format | Purpose                     |
| ----------------------- | ------ | --------------------------- |
| `WMSESSNP.P12`          | PKCS12 | Client identity certificate |
| `MacysRootCA.pem`       | PEM    | Root CA trust               |
| `MSTEnterpriseCA01.pem` | PEM    | Intermediate CA             |
| `MSTROOTCA.pem`         | PEM    | Alternative root CA         |

Used for SSL connections to TIBCO EMS. Host verification is disabled in the EMS connection factory.

---

## Database Connection Pooling

The application uses a **per-environment HikariCP pool cache** managed by `DbConnectionManager`. Instead of a single shared connection pool, each environment gets its own isolated pool, created lazily on first access.

### How It Works

![img.png](img.png)

### Pool Configuration

| Setting             | Value           | Rationale                                                             |
| ------------------- | --------------- | --------------------------------------------------------------------- |
| `maxPoolSize`       | 3               | Deliberately small — matches WMS DB resource limits                   |
| `minIdle`           | 1               | Keeps one warm connection to avoid cold-start latency                 |
| `connectionTimeout` | 5000ms          | Fail fast if DB is unreachable                                        |
| `readOnly`          | true            | All queries are read-only (order existence checks, inventory lookups) |
| `poolName`          | `wms-{envName}` | e.g., `wms-INT`, `wms-APP02` — visible in logs and JMX                |

### Key Behaviors

**Lazy creation**: Pools are not created at startup. A pool is created only when the first request for that environment arrives. This means no Oracle connections are opened until a user actually selects an environment.

**Stale pool eviction**: If a cached pool has been closed (e.g., Oracle timeout, network drop), `getDataSource()` detects this via `isClosed()`, evicts the stale entry, and creates a fresh pool transparently. Callers never see a closed pool.

**Null = DB unavailable**: When an environment has no `dbUrl` (e.g., LOCAL), `getDataSource()` returns `null` instead of throwing. The `WmsOrderRepository` factory (`fromDataSource(null)`) also returns `null`. This propagates cleanly through the service layer — no special error handling needed.

**Graceful shutdown**: All pools are closed on application shutdown via `@PreDestroy`. Individual pools can be closed explicitly via `closePool(envName)`.

### Connection Health Check

```java
dbConnectionManager.testConnection("INT")
// Executes: SELECT 1 FROM DUAL
// Returns: true (reachable) or false (unreachable, logged as warning)
```

Used by the web UI's connection badge (htmx) to show real-time DB connectivity status per environment.

### WmsOrderRepository

The repository is a plain Java class (not a Spring bean) that borrows connections from the pool via try-with-resources:

```java
// Check if order exists in WMS
boolean exists = repo.isOrderPresent("F", "624368122");
// Executes: SELECT 1 FROM orders WHERE tc_order_id = 'F624368122'

// Find allocatable inventory items
List<WmsInventoryItem> items = repo.findAllocatableItems("HFG", 50);
// Joins wm_inventory, item_wms, item_cbo — filters by ON_HAND_QTY > 0, ALLOCATABLE = 'Y'
```

Connections are returned to the pool immediately after each query. The repository does not own connection lifecycle.

### Local Development (H2)

When running with the `local` profile, H2 runs in **Oracle compatibility mode** (`MODE=Oracle`). The schema (`schema-local.sql`) creates the same `orders` and `wm_inventory` tables, allowing the same SQL to run against both H2 and Oracle without modification.

```yaml
# application-local.yml
spring.h2.console.enabled: true
spring.h2.console.path: /h2-console
```

Access H2 console at http://localhost:8080/h2-console when running locally.

---

## Key Design Decisions

- **2-second delay between orders**: Replicates original `ao.jar` behavior to avoid overwhelming JMS
- **Per-environment pool cache**: Each environment gets its own HikariCP pool — prevents connection leaks across environments and allows independent lifecycle management
- **H2 in Oracle mode**: Local dev uses H2 with Oracle compatibility for realistic SQL testing
- **Non-fatal JMS failures**: Orders are marked "generated" even if JMS publish fails
- **Base64 credentials**: All passwords in environment JSON are Base64-encoded (not encrypted)
- **Read-only by policy**: All DB connections are read-only — the app never writes to WMS Oracle
