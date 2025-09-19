const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
const path = require('path');
const fs = require('fs');

app.use(express.static(path.join(__dirname, 'public')));

let teams = {};
let teamCount = 0;
let buzzLocked = false;
let currentBuzz = null;

let questions = [];
let currentIndex = -1;

// Load questions.json if exists
const qFile = path.join(__dirname, 'questions.json');
if (fs.existsSync(qFile)) {
  try {
    questions = JSON.parse(fs.readFileSync(qFile));
    console.log("Loaded", questions.length, "questions");
  } catch (e) {
    console.error("Error parsing questions.json", e);
  }
}

io.on('connection', (socket) => {
  console.log('conn', socket.id);

  socket.on('joinTeam', (data, cb) => {
    teamCount++;
    const teamId = 'Team' + teamCount;
    teams[socket.id] = { name: data.teamName || teamId, score: 0, teamId };
    cb({ ok: true, teamId, allTeams: Object.values(teams) });
    io.emit('scoreboard', Object.values(teams));
  });

  socket.on('masterJoin', () => {
    socket.join('masters');
    socket.emit('scoreboard', Object.values(teams));
  });

  socket.on('nextQuestion', () => {
    if (questions.length === 0) return;
    currentIndex++;
    if (currentIndex >= questions.length) currentIndex = 0;
    const q = questions[currentIndex];
    buzzLocked = false;
    currentBuzz = null;
    io.emit('newQuestion', { text: q.Question, options: [q.Option1, q.Option2, q.Option3, q.Option4].filter(Boolean) });
    io.emit('resetBuzz');
  });

  socket.on('showAnswer', () => {
    if (currentIndex >= 0 && currentIndex < questions.length) {
      io.emit('revealAnswer', questions[currentIndex].Answer);
    }
  });

  socket.on('buzz', () => {
    if (buzzLocked) {
      socket.emit('buzzResult', { accepted: false });
      return;
    }
    buzzLocked = true;
    currentBuzz = socket.id;
    const t = teams[socket.id];
    if (t) {
      io.emit('buzzed', { teamId: t.teamId, name: t.name });
      io.to(socket.id).emit('buzzResult', { accepted: true });
    } else {
      socket.emit('buzzResult', { accepted: false });
    }
  });

  socket.on('awardPoints', (data) => {
    for (const sid in teams) {
      if (teams[sid].teamId === data.teamId) {
        teams[sid].score = (teams[sid].score || 0) + (data.points || 0);
      }
    }
    io.emit('scoreboard', Object.values(teams));
  });

  socket.on('resetBuzzFromMaster', () => {
    buzzLocked = false;
    currentBuzz = null;
    io.emit('resetBuzz');
  });

  socket.on('disconnect', () => {
    if (teams[socket.id]) {
      delete teams[socket.id];
      io.emit('scoreboard', Object.values(teams));
    }
  });
});

const PORT = process.env.PORT || 3000;
http.listen(PORT, () => console.log('Server listening on', PORT));
