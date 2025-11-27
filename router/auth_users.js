const express = require('express');
const jwt = require('jsonwebtoken');
let books = require("./booksdb.js");
const regd_users = express.Router();

let users = [];

const isValid = (username)=>{ //returns boolean
  return users.some((user) => user.username === username);
}

const authenticatedUser = (username,password)=>{ //returns boolean
  return users.some((user) => user.username === username && user.password === password);
}

//only registered users can login
regd_users.post("/login", (req,res) => {
  const { username, password } = req.body;
  if(!username || !password) {
    return res.status(400).json({message: "Username and password are required"});
  }
  if(!authenticatedUser(username, password)) {
    return res.status(403).json({message: "Invalid login. Check username and password"});
  }
  let accessToken = jwt.sign({
    data: password
  }, "access", { expiresIn: 60 * 60 });
  req.session.authorization = {
    accessToken, username
  }
  return res.status(200).json({message: "User successfully logged in"});
});

// Add a book review
regd_users.put("/auth/review/:isbn", (req, res) => {
  const username = req.session.authorization?.username;
  if(!username) {
    return res.status(403).json({message: "User not logged in"});
  }
  const isbn = req.params.isbn;
  const review = req.query.review;
  if(!review) {
    return res.status(400).json({message: "Review content is required"});
  }
  if(!books[isbn]) {
    return res.status(404).json({message: "Book not found"});
  }
  books[isbn].reviews[username] = review;
  return res.status(200).json({message: "Review successfully added/updated", reviews: books[isbn].reviews});
});

// Delete a book review
regd_users.delete("/auth/review/:isbn", (req, res) => {
  const username = req.session.authorization?.username;
  if(!username) {
    return res.status(403).json({message: "User not logged in"});
  }
  const isbn = req.params.isbn;
  if(!books[isbn]) {
    return res.status(404).json({message: "Book not found"});
  }
  if(books[isbn].reviews[username]) {
    delete books[isbn].reviews[username];
    return res.status(200).json({message: "Review successfully deleted", reviews: books[isbn].reviews});
  }
  return res.status(404).json({message: "Review not found for this user"});
});

module.exports.authenticated = regd_users;
module.exports.isValid = isValid;
module.exports.users = users;
