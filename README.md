```markdown
# FarmaBajío — Administración y Escalabilidad en MongoDB

Este repositorio contiene los archivos de configuración de Docker y los scripts de `mongosh` utilizados para implementar el diseño de colecciones, validación de esquemas, indexación, replicación (Replica Set) y particionamiento horizontal (Sharding) para la base de datos `farmabajio`.

## Requisitos previos

- [Docker](https://www.docker.com/) y Docker Compose instalados y en ejecución.

## Estructura del repositorio

```text
.
├── replica-set/
│   └── docker-compose.yml    # Clúster de 3 nodos (mongo1, mongo2, mongo3)
├── sharding/
│   └── docker-compose.yml    # Config server, 2 shards y router mongos
├── scripts/
│   ├── 01_recetas_indices.js # Validación ($jsonSchema), carga de 10,000 recetas e índice
│   └── 02_ventas_sharding.js # Habilitación de sharding por hash y carga de 50,000 ventas
└── README.md
```

---

## 1. Replicación (Replica Set) y Recetas

### Levantar los contenedores e iniciar el Replica Set

```bash
cd replica-set
docker compose up -d
```

Inicializar el Replica Set `rsFarma` desde `mongo1`:

**Bash (Linux / macOS / WSL):**

```bash
docker exec -it mongo1 mongosh --eval '
rs.initiate({
  _id: "rsFarma",
  members: [
    { _id: 0, host: "mongo1:27017" },
    { _id: 1, host: "mongo2:27017" },
    { _id: 2, host: "mongo3:27017" }
  ]
})'
```

**PowerShell (Windows):**

```powershell
docker exec -it mongo1 mongosh --eval "rs.initiate({_id: 'rsFarma', members: [{_id: 0, host: 'mongo1:27017'}, {_id: 1, host: 'mongo2:27017'}, {_id: 2, host: 'mongo3:27017'}]})"
```

Verificar qué nodo es `PRIMARY` y cuáles son `SECONDARY`:

**Bash (Linux / macOS / WSL):**

```bash
docker exec -it mongo1 mongosh --eval 'rs.status().members.map(m => ({ name: m.name, state: m.stateStr }))'
```

**PowerShell (Windows):**

```powershell
docker exec -it mongo1 mongosh --eval "rs.status().members.map(m => ({ name: m.name, state: m.stateStr }))"
```

### Ejecutar el script de validación, 10,000 recetas e índices

**Bash (Linux / macOS / WSL):**

```bash
docker exec -i mongo1 mongosh < ../scripts/01_recetas_indices.js
```

**PowerShell (Windows):**

```powershell
Get-Content ..\scripts\01_recetas_indices.js | docker exec -i mongo1 mongosh
```

### Prueba de replicación y tolerancia a fallos (failover)

**Bash (Linux / macOS / WSL):**

```bash
# Leer desde un secundario
docker exec -it mongo2 mongosh farmabajio --eval 'db.getMongo().setReadPref("secondary"); db.recetas.find().limit(5).toArray()'

# Apagar el nodo primario (ajustar si el primario es otro nodo)
docker stop mongo1

# Verificar el nuevo primario tras ~10-12 segundos
docker exec -it mongo2 mongosh --eval 'rs.status().members.map(m => ({ name: m.name, state: m.stateStr }))'

# Volver a encender mongo1 (regresará como SECONDARY)
docker start mongo1
```

**PowerShell (Windows):**

```powershell
# Leer desde un secundario
docker exec -it mongo2 mongosh farmabajio --eval "db.getMongo().setReadPref('secondary'); db.recetas.find().limit(5).toArray()"

# Apagar el nodo primario (ajustar si el primario es otro nodo)
docker stop mongo1

# Verificar el nuevo primario tras ~10-12 segundos
docker exec -it mongo2 mongosh --eval "rs.status().members.map(m => ({ name: m.name, state: m.stateStr }))"

# Volver a encender mongo1 (regresará como SECONDARY)
docker start mongo1
```

### Detener el entorno de Replica Set

```bash
docker compose down -v
```

---

## 2. Sharding (Particionamiento Horizontal)

### Levantar el clúster

```bash
cd sharding
docker compose up -d
```

### Inicializar los nodos internos y registrar los shards

**Bash (Linux / macOS / WSL):**

```bash
docker exec -it configsvr mongosh --eval 'rs.initiate({_id: "cfgRS", configsvr: true, members: [{_id: 0, host: "configsvr:27017"}]})'
docker exec -it shard1 mongosh --eval 'rs.initiate({_id: "shard1RS", members: [{_id: 0, host: "shard1:27017"}]})'
docker exec -it shard2 mongosh --eval 'rs.initiate({_id: "shard2RS", members: [{_id: 0, host: "shard2:27017"}]})'
```

**PowerShell (Windows):**

```powershell
docker exec -it configsvr mongosh --eval "rs.initiate({_id: 'cfgRS', configsvr: true, members: [{_id: 0, host: 'configsvr:27017'}]})"
docker exec -it shard1 mongosh --eval "rs.initiate({_id: 'shard1RS', members: [{_id: 0, host: 'shard1:27017'}]})"
docker exec -it shard2 mongosh --eval "rs.initiate({_id: 'shard2RS', members: [{_id: 0, host: 'shard2:27017'}]})"
```

Esperar unos segundos y agregar los shards al router `mongos`:

**Bash (Linux / macOS / WSL):**

```bash
docker exec -it mongos mongosh --eval '
sh.addShard("shard1RS/shard1:27017");
sh.addShard("shard2RS/shard2:27017");
sh.status();'
```

**PowerShell (Windows):**

```powershell
docker exec -it mongos mongosh --eval "sh.addShard('shard1RS/shard1:27017'); sh.addShard('shard2RS/shard2:27017'); sh.status();"
```

### Ejecutar el script de sharding y carga de 50,000 ventas

**Bash (Linux / macOS / WSL):**

```bash
docker exec -i mongos mongosh < ../scripts/02_ventas_sharding.js
```

**PowerShell (Windows):**

```powershell
Get-Content ..\scripts\02_ventas_sharding.js | docker exec -i mongos mongosh
```

### Verificar distribución y planes de ejecución

**Bash (Linux / macOS / WSL):**

```bash
docker exec -it mongos mongosh farmabajio --eval 'db.ventas.getShardDistribution()'
docker exec -it mongos mongosh farmabajio --eval 'db.ventas.find({ folio: "VTA-25000" }).explain("executionStats")'
docker exec -it mongos mongosh farmabajio --eval 'db.ventas.find({ sucursal: "Aguascalientes" }).explain("executionStats")'

```

**PowerShell (Windows):**

```powershell
docker exec -it mongos mongosh farmabajio --eval "db.ventas.getShardDistribution()"
docker exec -it mongos mongosh farmabajio --eval "db.ventas.find({ folio: 'VTA-25000' }).explain('executionStats')"
docker exec -it mongos mongosh farmabajio --eval "db.ventas.find({ sucursal: 'Aguascalientes' }).explain('executionStats')"
```

### Detener el entorno de Sharding

```bash
docker compose down -v
```
