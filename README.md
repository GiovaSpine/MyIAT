# MyIAT — My Image Annotation Tool

A web application for building **object detection datasets**: upload your images, draw bounding boxes on them from the browser, and export the labels ready for training (YOLO or COCO).

![Two birds labeled with bounding boxes](images/object-detection.jpg)

Developed as a university project for a web programming exam, with plain PHP, JavaScript, HTML and CSS: no frameworks or libraries.

## Features

- **Accounts**: sign up and log in; each user sees only their own works and images.
- **Works**: a work groups a set of images with its own classes (id, name and color).
- **Editor**: a canvas-based editor to draw, edit, hide and delete bounding boxes, with zoom and pan.
- **Saved on the server**: annotations are stored in the database, and the editor reopens on the last image you worked on.
- **Export**: download the labels of a work as a zip, in **YOLO** or **COCO** format.

The full user guide is available inside the app, on the **Guide** page (`pages/guide.html`).

| Works page | Editor |
|---|---|
| ![The works page](images/guide/works.png) | ![The editor](images/guide/editor-image.png) |

## The editor in action

![Drawing, editing and saving bounding boxes in the editor](images/editor-demo.gif)

## Software stack

| Part | Technology |
|---|---|
| Front end | HTML, CSS, JavaScript |
| Back end | PHP 8 (PDO, sessions, ZipArchive) |
| Database | MySQL / MariaDB |

## Running with Docker

### Requirements

Only **Docker** with the **Compose** plugin:

- Windows / macOS: [Docker Desktop](https://docs.docker.com/desktop/)
- Linux: [Docker Engine](https://docs.docker.com/engine/install/) and the [Compose plugin](https://docs.docker.com/compose/install/linux/)

You don't need to install PHP, a web server or a database.

### What it downloads

The first start downloads and builds:

| What | Used for |
|---|---|
| `php:8.3-cli-alpine` image | Base for the app image: PHP on a minimal Linux (Alpine) |
| A few Alpine packages | To compile the two missing PHP extensions (`pdo_mysql`, `zip`); the build tools are removed afterwards |
| `mariadb:11.4` image | The database |

Later starts reuse everything and download nothing.

### Start

From the project folder:

```bash
docker compose up --build
```

Then open **http://localhost:8080** and create an account from the **Sign Up** page.

The first start takes a few minutes; it is ready when the log shows `Development Server (http://0.0.0.0:8080) started`. The database tables are created automatically from `sql/database.sql`.

To keep the terminal free, start it in the background instead:

```bash
docker compose up -d            # start in the background
docker compose logs -f app      # follow the app log (Ctrl+C stops following, not the app)
```

Without `--build` the existing image is reused. Use `--build` again after changing the code, since the code is copied into the image.

> Port 8080 must be free. To use another one, change the left number in `compose.yaml` (for example `"8081:8080"`).

### Stop

To stop and remove the containers, from the project folder:

```bash
docker compose down
```

Accounts, works and uploaded images are kept: the next `docker compose up` starts from where you left off.

### What stays on your system

| What | Name | Removed by `docker compose down`? |
|---|---|---|
| Containers | `myiat-app-1`, `myiat-db-1` | Yes |
| Network | `myiat_default` | Yes |
| App image | `myiat-app` (about 160 MB) | No |
| Database image | `mariadb:11.4` (about 460 MB) | No |
| Volume with the database | `myiat_dbdata` | No |
| Volume with the uploaded images | `myiat_uploads` | No |
| Build cache | — | No |

### Remove everything

From the project folder:

```bash
docker compose down -v --rmi local
```

This removes the containers, the network, both volumes (**all accounts, works and uploaded images are deleted**) and the app image `myiat-app`.

`--rmi local` removes only `myiat-app`, the image built from this project's `Dockerfile`. It leaves `mariadb:11.4`, the database image downloaded from Docker Hub, because you may have had it before or use it in other projects. If you want to delete it too:

```bash
docker rmi mariadb:11.4
```

The `php:8.3-cli-alpine` image is different: it is used only while building `myiat-app`, so Docker keeps it in the **build cache** instead of the list shown by `docker images`. To delete it, together with the rest of the build cache:

```bash
docker builder prune
```

This asks for confirmation and removes **all** unused build cache, including that of other projects (they will only take longer to build next time).

To check that nothing is left: `docker images`, `docker volume ls`, `docker ps -a`.

## Running without Docker (XAMPP or similar)

1. Copy the project into the web server folder (for XAMPP: `htdocs`).
2. Create a database named `myiat` and import `sql/database.sql`.
3. `includes/dbaccess.php` defaults to `localhost`, database `myiat`, user `root` with an empty password (the XAMPP defaults). Change the defaults there, or set the `DB_HOST`, `DB_NAME`, `DB_USER` and `DB_PASS` environment variables.
4. In `php.ini`:
   - increase `max_file_uploads` and `upload_max_filesize` to create works with more images (up to 1000 per work, 10 MB each), and `post_max_size` to allow larger uploads;
   - export needs the `zip` extension: since PHP 8.2 you may need to uncomment `;extension=zip`.
5. Open the project folder in the browser (for example `http://localhost/MyIAT/`).

The Docker setup also blocks direct access to private folders (`uploads/`, `logs/`, `sql/`, `includes/`) through `docker/router.php`. Without Docker, configure the web server to do the same, for example with `.htaccess` rules on Apache.

## Project structure

```
├── index.php            Redirects to the home page
├── config.php           Paths, limits and validation rules
├── pages/               Pages (home, login, works, editor, export, guide, ...)
├── api/                 Server-side PHP endpoints that return JSON, called by the front-end JavaScript
├── includes/            Shared PHP: database access, header, footer, utilities
├── js/                  Front end; js/editor/ contains the editor
├── css/                 Style sheets
├── images/              Logo, icons and guide screenshots
├── sql/database.sql     Database schema
├── logs/                Error log and pending cleanup list (written by the app)
├── uploads/             Uploaded images, one folder per user and work (created by the app)
├── Dockerfile           App image
├── compose.yaml         App + database
└── docker/              PHP settings and router for the Docker image
```

## Credits

The bird photo used in the README, on the home page and in the guide screenshots is [Colorful Bee-eaters Perched on Branch](https://www.pexels.com/photo/colorful-bee-eaters-perched-on-branch-32737768/) by [Rajukhan Pathan](https://www.pexels.com/@rajukhanp/), from Pexels, used under the [Pexels License](https://www.pexels.com/license/).
