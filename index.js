const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const methodOverride = require('method-override');
const path = require('path');
const multer = require('multer');

const User = require('./models/user');
const Recipe = require('./models/recipe');
const Comment = require('./models/comment');

const app = express();

// Middleware
app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));
app.use(methodOverride('_method'));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static('uploads'));

// Session Setup
app.use(session({
  secret: 'recipeSecret',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: 'mongodb://127.0.0.1:27017/recipeApp' })
}));

// 🔐 Auth Middleware
function isAuthenticated(req, res, next) {
  if (!req.session.userId) return res.redirect('/login');
  next();
}

// 🔧 Multer setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

// 📍 Routes

// Home
app.get('/', (req, res) => {
  const loggedIn = !!req.session.userId;
  res.render('home', { loggedIn });
});

// Register
app.get('/register', (req, res) => res.render('auth/register'));

app.post('/register', async (req, res) => {
  const { username, email, password } = req.body;
  const newUser = await User.create({ username, email, password });
  req.session.userId = newUser._id;
  res.redirect('/login');
});

// Login
app.get('/login', (req, res) => res.render('auth/login'));

app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const foundUser = await User.findOne({ email });

  if (!foundUser || foundUser.password !== password) {
    return res.send('Invalid credentials');
  }

  req.session.userId = foundUser._id;
  res.redirect('/');
});

// Logout
app.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

// Upload Form
app.get('/recipes/new', isAuthenticated, (req, res) => {
  res.render('recipes/new');
});

// All Recipes
app.get('/recipes', isAuthenticated, async (req, res) => {
  const searchQuery = req.query.search || '';
  const regex = new RegExp(searchQuery, 'i');
  const recipes = await Recipe.find({ title: { $regex: regex } }).populate('createdBy');
  res.render('recipes/index', { recipes, searchQuery });
});

// Upload Recipe
app.post('/recipes', isAuthenticated, upload.single('image'), async (req, res) => {
  const { title, description, ingredients, steps, category } = req.body;
  await Recipe.create({
    title,
    description,
    ingredients,
    steps,
    category,
    isPublic: true,
    createdBy: req.session.userId,
    image: req.file ? '/uploads/' + req.file.filename : ''
  });
  res.redirect('/recipes');
});

// 🔍 View Single Recipe + Comments
app.get('/recipes/:id', isAuthenticated, async (req, res) => {
  const recipe = await Recipe.findById(req.params.id).populate('createdBy');
  const comments = await Comment.find({ recipeId: recipe._id }).populate('userId');
  res.render('recipes/show', { recipe, comments });
});

// ❤️ Like a Recipe
app.post('/recipes/:id/like', isAuthenticated, async (req, res) => {
  const recipe = await Recipe.findById(req.params.id);
  if (!recipe.likes.includes(req.session.userId)) {
    recipe.likes.push(req.session.userId);
    await recipe.save();
  }
  res.redirect('/recipes/' + req.params.id);
});

// 💬 Add Comment
app.post('/recipes/:id/comments', isAuthenticated, async (req, res) => {
  console.log('Incoming comment:', req.body.comment);
  await Comment.create({
    content: req.body.comment,
    userId: req.session.userId,
    recipeId: req.params.id
  });
  res.redirect('/recipes/' + req.params.id);
});

app.get('/my-recipes', isAuthenticated, async (req, res) => {
  const myRecipes = await Recipe.find({ createdBy: req.session.userId });
  res.render('recipes/myRecipes', { myRecipes, userId: req.session.userId });
});

app.delete('/recipes/:id', isAuthenticated, async (req, res) => {
  const recipe = await Recipe.findById(req.params.id);
  if (recipe.createdBy.equals(req.session.userId)) {
    await Recipe.findByIdAndDelete(req.params.id);
    await Comment.deleteMany({ recipeId: req.params.id });
    return res.redirect('/my-recipes');
  }
  res.send('Unauthorized to delete this recipe.');
});







// Start Server
app.listen(3000, () => {
  console.log('Server running at http://localhost:3000');
});
