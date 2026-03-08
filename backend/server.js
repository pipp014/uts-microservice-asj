const express = require('express');
const app = express();
const port = 5000;

app.get('/', (req, res) => {
    res.json({ message: "Backend Service is running (ASJ Project)" });
});

app.listen(port, () => console.log(`Backend running on port ${port}`));
