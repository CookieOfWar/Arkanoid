class ArkanoidGame {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext("2d");

    this.WIDTH = this.canvas.width;
    this.HEIGHT = this.canvas.height;

    this.standartBall = {
      x: this.WIDTH / 2,
      y: this.HEIGHT / 2,
      radius: 15,
      dx: 0.3,
      dy: 3,
      standartSpeed: 3,
      multiplierSpeed: 1,
    };
    this.balls = [];
    this.balls.push(this.standartBall);

    this.paddle = {
      width: 150,
      height: 20,
      x: this.WIDTH / 2,
      y: this.HEIGHT - 10 - 20,
      speed: 10,
      dx: 0,
    };
    this.paddleNormalWidth = this.paddle.width;

    this.brickRowCount = 6;
    this.brickColumnCount = 11;
    this.brickPadding = 2;
    this.brickOffsetLeft = 30;
    this.brickWidth =
      (this.WIDTH - 2 * this.brickOffsetLeft) / this.brickColumnCount -
      this.brickPadding;
    this.brickHeight = 20;
    this.brickOffsetTop = 60;

    this.brickColors = [
      "#bebebe",
      "#ff0000",
      "#0000ff",
      "#00ff00",
      "#ff9100",
      "#ff00ff",
      "#ffff00",
      "#9900ff",
    ];

    this.bricks = [];
    this.initBricks();

    this.score = 0;
    this.lives = 3;
    this.gameOver = false;
    this.gameWon = false;
    this.paused = false;

    this.powerUps = [];
    this.powerUpTypes = ["multiball", "expand", "slow"];

    this.keys = {};
    this.setupControls();

    this.animationId = null;

    this.expantionTimer = null;
  }

  initBricks() {
    for (let row = 0; row < this.brickRowCount; row++) {
      this.bricks[row] = [];
      for (let col = 0; col < this.brickColumnCount; col++) {
        const hits = row == 0 ? 2 : 1; // кол-во ударов по кирпичу
        this.bricks[row][col] = {
          x: 0,
          y: 0,
          durability: hits,
          color: this.brickColors[row],
          hasPowerUp: Math.random() < 0.15,
        };
      }
    }
  }

  setupControls() {
    document.addEventListener("keydown", (e) => {
      this.keys[e.key] = true;
      if (e.key === " " && (this.gameOver || this.gameWon)) {
        this.restart();
      } else if (e.key === " " && !this.gameOver && !this.gameWon) {
        this.paused = !this.paused;
      }
    });

    document.addEventListener("keyup", (e) => {
      this.keys[e.key] = false;
    });
  }

  updatePaddle() {
    if (this.keys["ArrowLeft"] && this.paddle.x > 0) {
      this.paddle.x -= this.paddle.speed;
    }
    if (
      this.keys["ArrowRight"] &&
      this.paddle.x + this.paddle.width < this.WIDTH
    ) {
      this.paddle.x += this.paddle.speed;
    }
  }

  updateBall() {
    for (let i = 0; i < this.balls.length; i++) {
      const ball = this.balls[i];
      ball.x += ball.dx * ball.multiplierSpeed;
      ball.y += ball.dy * ball.multiplierSpeed;

      // Стены
      if (ball.x + ball.radius > this.WIDTH || ball.x - ball.radius < 0) {
        ball.dx = -ball.dx;
      }

      if (ball.y - ball.radius < 0) {
        ball.dy = -ball.dy;
      }

      // Платформа
      if (
        ball.y + ball.radius > this.paddle.y &&
        ball.x > this.paddle.x &&
        ball.x < this.paddle.x + this.paddle.width
      ) {
        const hitPos = (ball.x - this.paddle.x) / this.paddle.width; // точка попадания по платформе 0-1
        const angle = (hitPos - 0.5) * Math.PI * 0.6;

        ball.dx = ball.standartSpeed * Math.sin(angle);
        ball.dy = -ball.standartSpeed * Math.cos(angle);
      }

      // Пол
      if (ball.y - ball.radius > this.HEIGHT) {
        if (this.balls.length > 1) {
          this.balls.splice(i, 1);
        } else {
          this.lives--;
          if (this.lives <= 0) {
            this.gameOver = true;
          } else {
            this.resetBall();
          }
        }
      }
    }
  }

  updateBricks() {
    let allBroken = true;

    for (let row = 0; row < this.brickRowCount; row++) {
      for (let col = 0; col < this.brickColumnCount; col++) {
        const brick = this.bricks[row][col];

        if (brick.durability > 0) {
          allBroken = false;

          brick.x =
            col * (this.brickWidth + this.brickPadding) + this.brickOffsetLeft;
          brick.y =
            row * (this.brickHeight + this.brickPadding) + this.brickOffsetTop;

          for (let i = 0; i < this.balls.length; i++) {
            const ball = this.balls[i];

            if (
              ball.x > brick.x &&
              ball.x < brick.x + this.brickWidth &&
              ((ball.y - ball.radius < brick.y + this.brickHeight &&
                ball.y - ball.radius > brick.y) ||
                (ball.y + ball.radius > brick.y &&
                  ball.y + ball.radius < brick.y + this.brickHeight))
            ) {
              ball.dy = -ball.dy;
              brick.durability--;

              if (brick.durability <= 0) {
                this.score += 80;

                if (brick.hasPowerUp) {
                  this.spawnPowerUp(brick.x + this.brickWidth / 2, brick.y);
                }
              }
            } else if (
              ball.y > brick.y &&
              ball.y < brick.y + this.brickHeight &&
              ((ball.x - ball.radius < brick.x + this.brickWidth &&
                ball.x - ball.radius > brick.x) ||
                (ball.x + ball.radius > brick.x &&
                  ball.x + ball.radius < brick.x + this.brickWidth))
            ) {
              ball.dx = -ball.dx;
              brick.durability--;

              if (brick.durability <= 0) {
                this.score += 80;

                if (brick.hasPowerUp) {
                  this.spawnPowerUp(brick.x + this.brickWidth / 2, brick.y);
                }
              }
            }
          }
        }
      }
    }

    if (allBroken) {
      this.gameWon = true;
    }
  }

  spawnPowerUp(x, y) {
    const type =
      this.powerUpTypes[Math.floor(Math.random() * this.powerUpTypes.length)];
    this.powerUps.push({
      x: x,
      y: y,
      width: 30,
      height: 15,
      dy: 2,
      type: type,
    });
  }

  updatePowerUps() {
    this.powerUps = this.powerUps.filter((powerUp) => {
      powerUp.y += powerUp.dy;

      if (
        powerUp.x > this.paddle.x &&
        powerUp.x < this.paddle.x + this.paddle.width &&
        powerUp.y + powerUp.height > this.paddle.y
      ) {
        this.activatePowerUp(powerUp.type);
        return false;
      }

      return powerUp.y < this.HEIGHT;
    });
  }

  activatePowerUp(type) {
    switch (type) {
      case "expand":
        if (this.expantionTimer) {
          clearTimeout(this.expantionTimer);
        }
        const normalWidth = this.paddleNormalWidth;
        this.paddle.width = Math.min(this.WIDTH / 4, this.paddle.width + 30);
        this.expantionTimer = setTimeout(() => {
          this.paddle.width = normalWidth;
        }, 10000);
        break;

      case "slow":
        for (let i = 0; i < this.balls.length; i++) {
          const ball = this.balls[i];
          ball.multiplierSpeed -= 0.5;
        }
        break;
      case "multiball":
        const ball = this.balls[0];
        let newBall1 = { ...this.standartBall };
        let newBall2 = { ...this.standartBall };

        newBall1.dx =
          (Math.random() * this.standartBall.standartSpeed * 2 -
            this.standartBall.standartSpeed) /
          2;
        newBall2.dx =
          (Math.random() * this.standartBall.standartSpeed * 2 -
            this.standartBall.standartSpeed) /
          2;

        newBall1.dy = ball.dy > 0 ? -ball.dy : ball.dy;
        newBall1.dy += Math.random() * 0.2 - 0.1;
        newBall2.dy = ball.dy > 0 ? -ball.dy : ball.dy;
        newBall2.dy += Math.random() * 0.2 - 0.1;

        newBall1.x = this.paddle.x + this.paddle.width / 2;
        newBall2.x = this.paddle.x + this.paddle.width / 2;

        newBall1.y = this.paddle.y - 3 - newBall1.radius;
        newBall2.y = this.paddle.y - 3 - newBall2.radius;

        this.balls.push(newBall1);
        this.balls.push(newBall2);
        break;
    }
  }

  resetBall() {
    this.balls = [];
    this.balls.push(this.standartBall);
    const ball = this.balls[0];
    ball.x = this.WIDTH / 2;
    ball.y =
      this.brickOffsetTop +
      (this.brickHeight + this.brickPadding) * this.brickRowCount +
      this.standartBall.radius +
      10;
    ball.dy = ball.standartSpeed;
    ball.dx = Math.round(
      Math.random() * ball.standartSpeed * 2 - ball.standartSpeed,
    );

    ball.multiplierSpeed = 1;
  }

  draw() {
    this.ctx.fillStyle = "#000";
    this.ctx.fillRect(0, 0, this.WIDTH, this.HEIGHT);

    // шар
    for (let i = 0; i < this.balls.length; i++) {
      const ball = this.balls[i];
      this.ctx.beginPath();
      this.ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      this.ctx.fillStyle = "#FFF";
      this.ctx.fill();
      this.ctx.closePath();
    }

    // платформа
    const gradient = this.ctx.createLinearGradient(
      this.paddle.x,
      0,
      this.paddle.x + this.paddle.width,
      0,
    );
    gradient.addColorStop(0, "#FF8800");
    gradient.addColorStop(0.5, "#FFAA00");
    gradient.addColorStop(1, "#FF8800");

    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(
      this.paddle.x,
      this.paddle.y,
      this.paddle.width,
      this.paddle.height,
    );

    // кирпичи
    for (let row = 0; row < this.brickRowCount; row++) {
      for (let col = 0; col < this.brickColumnCount; col++) {
        const brick = this.bricks[row][col];

        if (brick.durability > 0) {
          this.ctx.fillStyle = brick.color;
          this.ctx.fillRect(
            brick.x,
            brick.y,
            this.brickWidth,
            this.brickHeight,
          );

          this.ctx.strokeStyle = "#000";
          this.ctx.lineWidth = 1;
          this.ctx.strokeRect(
            brick.x,
            brick.y,
            this.brickWidth,
            this.brickHeight,
          );

          // прочные кирпичи
          if (brick.status === 2) {
            this.ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
            this.ctx.fillRect(
              brick.x + 2,
              brick.y + 2,
              this.brickWidth - 4,
              this.brickHeight - 4,
            );
          }
        }
      }
    }

    this.powerUps.forEach((powerUp) => {
      this.ctx.fillStyle = "#00FFFF";
      this.ctx.fillRect(
        powerUp.x - powerUp.width / 2,
        powerUp.y,
        powerUp.width,
        powerUp.height,
      );
      this.ctx.strokeStyle = "#FFF";
      this.ctx.strokeRect(
        powerUp.x - powerUp.width / 2,
        powerUp.y,
        powerUp.width,
        powerUp.height,
      );
    });

    // ui
    this.updateUI();

    // окончание игры
    if (this.gameOver || this.gameWon) {
      this.ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
      this.ctx.fillRect(0, 0, this.WIDTH, this.HEIGHT);

      this.ctx.fillStyle = this.gameWon ? "#00FF00" : "#FF0000";
      this.ctx.font = "48px Courier New";
      this.ctx.textAlign = "center";
      this.ctx.fillText(
        this.gameWon ? "ПОБЕДА!" : "ИГРА ОКОНЧЕНА(",
        this.WIDTH / 2,
        this.HEIGHT / 2,
      );

      this.ctx.font = "20px Courier New";
      this.ctx.fillStyle = "#FFF";
      this.ctx.fillText(
        "Нажмите ПРОБЕЛ, чтобы начать заново",
        this.WIDTH / 2,
        this.HEIGHT / 2 + 50,
      );
    }

    if (this.paused) {
      this.ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
      this.ctx.fillRect(0, 0, this.WIDTH, this.HEIGHT);

      this.ctx.fillStyle = "#FFF";
      this.ctx.font = "48px Courier New";
      this.ctx.textAlign = "center";
      this.ctx.fillText("ПАУЗА", this.WIDTH / 2, this.HEIGHT / 2);
    }
  }

  updateUI() {
    document.getElementById("score").textContent = `Счет: ${this.score}`;
    document.getElementById("lives").textContent = `Жизни: ${this.lives}`;
  }

  loop() {
    if (!this.gameOver && !this.gameWon && !this.paused) {
      this.updatePaddle();
      this.updateBall();
      this.updateBricks();
      this.updatePowerUps();
    }

    if (this.paused) cancelAnimationFrame(this.animationId);

    this.draw();
    if (!this.paused)
      for (let i = 0; i < this.balls.length; i++) {
        const ball = this.balls[i];
        ball.multiplierSpeed = Math.min(5, ball.multiplierSpeed + 0.0005);
      }
    this.animationId = requestAnimationFrame(() => this.loop());
  }

  restart() {
    this.balls = [];
    this.balls.push(this.standartBall);
    this.paddle.x = (this.WIDTH - this.paddle.width) / 2;
    this.paddle.width = 150;
    this.score = 0;
    this.lives = 4;
    this.gameOver = false;
    this.gameWon = false;
    this.powerUps = [];
    this.initBricks();
  }

  start() {
    this.loop();
  }
}

const game = new ArkanoidGame("game");
game.start();
