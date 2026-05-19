let capture;
let handpose;
let predictions = [];

let score = 0;
let gameState = 'HOME'; // 狀態：'HOME', 'PLAYING', 'GAME_OVER'
let gameTimer = 30 * 60; // 30秒遊戲時間

let foods = [];
let nextFoodFrame = 0;

// 首頁背景用的水果陣列
let homeFruits = [];
const homeFruitCount = 14; 

// 實時追蹤的手指座標
let fingerX = 0;
let fingerY = 0;

// 🌟 修正點：確保所有畫面會用到的色彩系統都完整宣告，絕對不噴紅字！
const colorPrimary = '#00a2ff';  // 霓虹亮藍色（指針）
const colorSuccess = '#2ecc71';  // 鮮豔綠色
const colorDanger = '#e74c3c';   // 🔴 補回漏掉的警示紅色（解決 line 157 卡死問題）
const colorHomeBg = '#fff9db';   // 首頁暖黃色背景

function setup() {
    let canvas = createCanvas(windowWidth, windowHeight);
    canvas.parent('canvas-container');

    // 1. 初始化首頁水果：固定原地柔和搖擺
    let fruitsList = ["🍎", "🍌", "🍉", "🥦", "🍓", "🍇", "🍍", "🥝"];
    for (let i = 0; i < homeFruitCount; i++) { 
        homeFruits.push({
            x: random(80, width - 80),
            y: random(80, height - 80),
            label: random(fruitsList),
            size: random(55, 80), 
            angle: random(TWO_PI),
            waveSpeed: random(0.02, 0.05) 
        });
    }

    // 2. 相機解析度限制 640x480
    capture = createCapture(VIDEO);
    capture.size(640, 480); 
    capture.hide();

    // 3. AI 偵測門檻調低至 0.4 (防陰影脫鉤)
    let options = {
        detectionConfidence: 0.4, 
        maxContinuousChecks: 5
    };

    // 初始化 ml5 Handpose 模型
    handpose = ml5.handpose(capture, options, () => {
        console.log("AI 高靈敏度模型已載入！");
    });
    
    handpose.on('predict', results => {
        predictions = results;
    });

    textAlign(CENTER, CENTER);
}

function draw() {
    if (gameState === 'HOME') {
        drawHomeScreen();
    } else if (gameState === 'PLAYING') {
        drawPlayingScreen();
    } else if (gameState === 'GAME_OVER') {
        drawGameOverScreen();
    }
}

// --------------------------------------------------
// 畫面 1：可愛水果首頁
// --------------------------------------------------
function drawHomeScreen() {
    background(colorHomeBg);
    cursor(ARROW);

    for (let f of homeFruits) {
        push();
        translate(f.x, f.y);
        rotate(sin(frameCount * f.waveSpeed) * 0.25); 
        textSize(f.size);
        text(f.label, 0, 0);
        pop();
    }

    // 標題裝飾底色
    noStroke();
    fill(255, 255, 255, 200);
    rect(width / 2 - 250, height / 2 - 230, 500, 100, 20);

    // 遊戲標題
    fill('#2d3748');
    textSize(width * 0.045);
    textStyle(BOLD);
    text("🍎 健康飲食大作戰 🍌", width / 2, height / 2 - 180);

    // 開始按鈕位置設定
    let btnW = 240;
    let btnH = 65;
    let btnX = width / 2 - btnW / 2;
    let btnY = height / 2 - 80;

    let isHover = mouseX > btnX && mouseX < btnX + btnW && mouseY > btnY && mouseY < btnY + btnH;
    fill(0, 0, 0, 30);
    rect(btnX + 4, btnY + 4, btnW, btnH, 35);

    if (isHover) {
        fill('#ffda5e'); 
        cursor(HAND);
    } else {
        fill('#ffeb3b'); 
        cursor(ARROW);
    }
    stroke('#f1c40f');
    strokeWeight(4);
    rect(btnX, btnY, btnW, btnH, 35);

    noStroke();
    fill('#2d3748');
    textSize(26);
    textStyle(BOLD);
    text("開始遊戲 🚀", width / 2, btnY + btnH / 2);

    // 規則面板
    let ruleW = 600; 
    let ruleH = 210; 
    let ruleX = width / 2 - ruleW / 2;
    let ruleY = btnY + btnH + 30;

    fill(255, 255, 255, 235);
    stroke('#e2e8f0');
    strokeWeight(2);
    rect(ruleX, ruleY, ruleW, ruleH, 15);

    fill('#4a5568');
    textSize(18);
    textStyle(BOLD);
    textAlign(CENTER, TOP);
    text("📜 遊戲規則說明 📜", width / 2, ruleY + 15);

    textAlign(LEFT, TOP);
    textSize(14); 
    textStyle(NORMAL);
    fill('#2d3748');
    let lineSpacing = 26;
    let textLeftX = width / 2 - 275; 

    text("1. 請坐在筆電正前方，將手掌大方張開，並伸出「食指」進行追蹤。", textLeftX, ruleY + 50);
    text("2. 移動指尖控制藍色光圈，碰撞 🍎 🍌 🍉 🥦 等健康水果 ➔ 加 10 分。", textLeftX, ruleY + 50 + lineSpacing);
    text("3. 當心！請迅速移開指尖，閃躲 🍟 🥤 🍔 🍩 等垃圾食物 ➔ 扣 10 分。", textLeftX, ruleY + 50 + lineSpacing * 2);
    text("4. 每局遊戲挑戰時間為 30 秒，看誰能獲得最高分！", textLeftX, ruleY + 50 + lineSpacing * 3);

    // 這裡成功讀取補回來的 colorDanger，絕不卡死
    fill(colorDanger);
    textStyle(BOLD);
    text("💡 提示：若指尖藍圈消失，請微調筆電螢幕角度，避開頭頂燈光直射陰影！", textLeftX, ruleY + 52 + lineSpacing * 4);

    textAlign(CENTER, CENTER); 
}

// --------------------------------------------------
// 畫面 2：遊戲進行中 (影像辨識)
// --------------------------------------------------
function drawPlayingScreen() {
    cursor(ARROW);
    translate(width, 0);
    scale(-1, 1);
    image(capture, 0, 0, width, height);
    translate(width, 0);
    scale(-1, 1); 

    fill(255, 255, 255, 140); 
    noStroke();
    rect(0, 0, width, height);

    gameTimer--;
    if (gameTimer <= 0) gameState = 'GAME_OVER';

    if (predictions.length > 0) {
        let indexFingerTip = predictions[0].landmarks[8]; 
        fingerX = map(indexFingerTip[0], 0, 640, width, 0); 
        fingerY = map(indexFingerTip[1], 0, 480, 0, height);
    }

    fill('#ffffff');
    rect(40, 20, width - 80, 65, 18);
    fill('#1a202c');
    textSize(24);
    textStyle(BOLD);
    textAlign(LEFT, CENTER);
    text("🍏 得分: " + score, 80, 52);
    textAlign(RIGHT, CENTER);
    text("⏳ 倒數: " + ceil(gameTimer / 60) + "s", width - 80, 52);
    textAlign(CENTER, CENTER);

    // 水果高密度掉落速率
    if (frameCount > nextFoodFrame) {
        generateFood();
        nextFoodFrame = frameCount + random(10, 25); 
    }

    for (let i = foods.length - 1; i >= 0; i--) {
        foods[i].y += foods[i].speed; 
        
        // 純食物 Emoji 圖案 (放大至 70 號字體，無干擾底圈)
        fill(255);
        textSize(70); 
        text(foods[i].label, foods[i].x, foods[i].y);

        let d = dist(fingerX, fingerY, foods[i].x, foods[i].y);
        if (d < 65) { 
            if (foods[i].type === 'good') { score += 10; } 
            else { score = max(0, score - 10); }
            foods.splice(i, 1);
            continue;
        }
        if (foods[i].y > height + 60) { foods.splice(i, 1); }
    }

    // 指尖藍色同心圓 (純白內芯加高亮霓虹發光，暗處更清晰)
    if (predictions.length > 0) {
        push();
        noFill();
        stroke(0, 162, 255, 60); strokeWeight(6);
        ellipse(fingerX, fingerY, 65, 65);
        stroke(0, 162, 255, 220); strokeWeight(5);
        ellipse(fingerX, fingerY, 40, 40); 
        stroke(255, 255, 255, 240); strokeWeight(2.5);
        ellipse(fingerX, fingerY, 20, 20);
        fill(colorPrimary); noStroke();
        ellipse(fingerX, fingerY, 10, 10);
        pop();
    }
}

function drawGameOverScreen() {
    background(colorHomeBg);
    fill('#1a202c');
    textSize(45);
    textStyle(BOLD);
    text("挑戰結束！", width / 2, height / 2 - 60);
    fill(colorSuccess);
    text("你的健康分數: " + score + " 分", width / 2, height / 2 + 10);
    fill('#7f8c8d');
    textSize(18);
    textStyle(NORMAL);
    text("點擊螢幕 返回首頁", width / 2, height / 2 + 100);
}

function mousePressed() {
    if (gameState === 'HOME') {
        let btnW = 240;
        let btnH = 65;
        let btnX = width / 2 - btnW / 2;
        let btnY = height / 2 - 80;
        if (mouseX > btnX && mouseX < btnX + btnW && mouseY > btnY && mouseY < btnY + btnH) {
            gameState = 'PLAYING';
            score = 0;
            gameTimer = 30 * 60; 
            foods = [];
        }
    } else if (gameState === 'GAME_OVER') {
        gameState = 'HOME'; 
    }
}

function generateFood() {
    let goodOptions = [{label:"🍎",type:"good"}, {label:"🍌",type:"good"}, {label:"🍉",type:"good"}, {label:"🥦",type:"good"}];
    let badOptions = [{label:"🍟",type:"bad"}, {label:"🥤",type:"bad"}, {label:"🍔",type:"bad"}, {label:"🍩",type:"bad"}];
    
    let isGood = random() > 0.50;
    let item = isGood ? random(goodOptions) : random(badOptions);
    
    let itemSpeed = random(3.5, 6.5);
    if (random() > 0.82) itemSpeed = random(7.5, 11.0); 
    
    foods.push({ x: random(80, width - 80), y: -50, label: item.label, type: item.type, speed: itemSpeed });
}

function windowResized() {
    resizeCanvas(windowWidth, windowHeight);
}