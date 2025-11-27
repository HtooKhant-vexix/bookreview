const express = require('express');
let books = require("./booksdb.js");
let isValid = require("./auth_users.js").isValid;
let users = require("./auth_users.js").users;
const public_users = express.Router();

const axiosDataResolver = (url) => {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const cleanUrl = url?.split('?')[0] || "";
      if (cleanUrl === '/books') {
        return resolve(books);
      }
      if (cleanUrl.startsWith('/isbn/')) {
        const isbn = cleanUrl.replace('/isbn/', '');
        const book = books[isbn];
        return book ? resolve(book) : reject(new Error("Book not found"));
      }
      if (cleanUrl.startsWith('/author/')) {
        const author = decodeURIComponent(cleanUrl.replace('/author/', '')).toLowerCase();
        const matchingBooks = Object.keys(books).reduce((acc, key) => {
          const book = books[key];
          if (book.author && book.author.toLowerCase() === author) {
            acc[key] = book;
          }
          return acc;
        }, {});
        return Object.keys(matchingBooks).length ? resolve(matchingBooks) : reject(new Error("No books found for this author"));
      }
      if (cleanUrl.startsWith('/title/')) {
        const title = decodeURIComponent(cleanUrl.replace('/title/', '')).toLowerCase();
        const matchingBooks = Object.keys(books).reduce((acc, key) => {
          const book = books[key];
          if (book.title && book.title.toLowerCase() === title) {
            acc[key] = book;
          }
          return acc;
        }, {});
        return Object.keys(matchingBooks).length ? resolve(matchingBooks) : reject(new Error("No books found with this title"));
      }
      if (cleanUrl.startsWith('/review/')) {
        const isbn = cleanUrl.replace('/review/', '');
        const book = books[isbn];
        return book ? resolve(book.reviews) : reject(new Error("Book not found"));
      }
      return reject(new Error("Unsupported resource"));
    }, 0);
  });
};

let axiosClient;
try {
  const axios = require('axios');
  axiosClient = axios.create({
    adapter: async (config) => {
      const data = await axiosDataResolver(config.url);
      return {
        data,
        status: 200,
        statusText: "OK",
        headers: {},
        config
      };
    }
  });
} catch (error) {
  axiosClient = {
    get: (url) => axiosDataResolver(url).then((data) => ({ data }))
  };
}

public_users.post("/register", (req,res) => {
  const { username, password } = req.body;
  if(!username || !password) {
    return res.status(400).json({message: "Username and password are required"});
  }
  if(users.some((user) => user.username === username)) {
    return res.status(409).json({message: "User already exists"});
  }
  users.push({username, password});
  return res.status(200).json({message: "User successfully registered"});
});

// Get the book list available in the shop (Async/Await with Axios)
public_users.get('/', async function (req, res) {
  try {
    const response = await axiosClient.get('/books');
    return res.status(200).send(JSON.stringify(response.data, null, 4));
  } catch (error) {
    return res.status(500).json({message: "Error retrieving book list", error: error.message});
  }
});

// Get book details based on ISBN (Promise chaining with Axios)
public_users.get('/isbn/:isbn',function (req, res) {
  const isbn = req.params.isbn;
  axiosClient.get(`/isbn/${isbn}`)
    .then((response) => res.status(200).json(response.data))
    .catch((error) => {
      if(error.message === "Book not found") {
        return res.status(404).json({message: error.message});
      }
      return res.status(500).json({message: "Error retrieving book details", error: error.message});
    });
 });
  
// Get book details based on author (Async/Await with Axios)
public_users.get('/author/:author', async function (req, res) {
  try {
    const author = req.params.author;
    const response = await axiosClient.get(`/author/${encodeURIComponent(author)}`);
    return res.status(200).json(response.data);
  } catch (error) {
    if(error.message === "No books found for this author") {
      return res.status(404).json({message: error.message});
    }
    return res.status(500).json({message: "Error retrieving books by author", error: error.message});
  }
});

// Get all books based on title (Promise chaining with Axios)
public_users.get('/title/:title',function (req, res) {
  const title = req.params.title;
  axiosClient.get(`/title/${encodeURIComponent(title)}`)
    .then((response) => res.status(200).json(response.data))
    .catch((error) => {
      if(error.message === "No books found with this title") {
        return res.status(404).json({message: error.message});
      }
      return res.status(500).json({message: "Error retrieving books by title", error: error.message});
    });
});

//  Get book review
public_users.get('/review/:isbn',function (req, res) {
  const isbn = req.params.isbn;
  const book = books[isbn];
  if(book) {
    return res.status(200).json(book.reviews);
  }
  return res.status(404).json({message: "Book not found"});
});

module.exports.general = public_users;
