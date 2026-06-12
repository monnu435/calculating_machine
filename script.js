// DOM Elements
const calculator = document.getElementById('calculator');
const displayExpression = document.getElementById('expression-preview');
const displayCurrent = document.getElementById('current-input');
const toggleSciBtn = document.getElementById('toggle-sci');
const toggleHistoryBtn = document.getElementById('toggle-history');
const toggleThemeBtn = document.getElementById('toggle-theme');
const themeIcon = document.getElementById('theme-icon');
const historyPanel = document.getElementById('history-panel');
const historyList = document.getElementById('history-list');
const clearHistoryBtn = document.getElementById('clear-history');
const degRadBtn = document.getElementById('deg-rad-btn');

// Calculator State
let expression = ''; // User-facing expression string
let lastResult = null; // Result of the last calculation
let isCalculated = false; // Flag to check if we just evaluated an expression
let angleMode = 'DEG'; // DEG or RAD for trigonometric functions
let history = JSON.parse(localStorage.getItem('calc_history')) || [];

// Custom Math Functions for evaluation context
const MathCtx = {
  sin: (x) => angleMode === 'DEG' ? Math.sin(x * Math.PI / 180) : Math.sin(x),
  cos: (x) => angleMode === 'DEG' ? Math.cos(x * Math.PI / 180) : Math.cos(x),
  tan: (x) => angleMode === 'DEG' ? Math.tan(x * Math.PI / 180) : Math.tan(x),
  log: (x) => Math.log10(x),
  ln: (x) => Math.log(x),
  sqrt: (x) => Math.sqrt(x),
  abs: (x) => Math.abs(x),
  fact: (n) => {
    if (n < 0 || !Number.isInteger(n)) return NaN;
    if (n === 0 || n === 1) return 1;
    let result = 1;
    for (let i = 2; i <= n; i++) result *= i;
    return result;
  },
  pi: Math.PI,
  e: Math.E
};

// Initialize Application
function init() {
  loadTheme();
  renderHistory();
  setupEventListeners();
  updateDisplay();
}

// 1. Theme Manager
function loadTheme() {
  const savedTheme = localStorage.getItem('calc_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcon(savedTheme);
}

function updateThemeIcon(theme) {
  if (theme === 'light') {
    themeIcon.setAttribute('data-lucide', 'sun');
  } else {
    themeIcon.setAttribute('data-lucide', 'moon');
  }
  if (window.lucide) lucide.createIcons();
}

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('calc_theme', newTheme);
  updateThemeIcon(newTheme);
}

// 2. Display Manager
function updateDisplay() {
  // Format operator characters for prettier screen view
  let viewExpr = expression
    .replace(/\*/g, ' × ')
    .replace(/\//g, ' ÷ ')
    .replace(/\+/g, ' + ')
    .replace(/-/g, ' − ')
    .replace(/\^/g, ' ^ ')
    .replace(/mod/g, ' mod ');

  displayExpression.textContent = viewExpr;
  
  if (isCalculated && lastResult !== null) {
    displayCurrent.textContent = formatResult(lastResult);
  } else {
    displayCurrent.textContent = getActiveInputPiece() || '0';
  }
  
  // Scroll to right if text overflows
  displayExpression.scrollLeft = displayExpression.scrollWidth;
  displayCurrent.scrollLeft = displayCurrent.scrollWidth;
}

// Get the last typed token/number to display in the main display
function getActiveInputPiece() {
  if (!expression) return '';
  // Split expression by operators to get the current typing token
  const tokens = expression.split(/[\+\-\*\/]/);
  const lastToken = tokens[tokens.length - 1].trim();
  return lastToken;
}

function formatResult(num) {
  if (isNaN(num)) return 'Error';
  if (num === Infinity || num === -Infinity) return 'Overflow';
  
  // Avoid floating point precision issues (e.g. 0.1 + 0.2 = 0.30000000000000004)
  const temp = Number(num.toFixed(12));
  
  // If result is very long, convert to exponential notation
  if (Math.abs(temp) > 1e12 || (Math.abs(temp) < 1e-6 && temp !== 0)) {
    return temp.toExponential(6);
  }
  
  return temp.toString();
}

// 3. Calculator Core Logic
function handleInput(value) {
  if (isCalculated) {
    // If a calculation was just done, starting to type a number clears the screen
    // but typing an operator appends to the last result
    if (/^[0-9.]/.test(value) || ['pi', 'e', 'sin', 'cos', 'tan', 'log', 'ln', 'sqrt', 'abs', 'open-paren'].includes(value)) {
      expression = '';
    } else if (['add', 'subtract', 'multiply', 'divide', 'power', 'mod'].includes(value)) {
      expression = lastResult !== null && !isNaN(lastResult) ? formatResult(lastResult) : '';
    }
    isCalculated = false;
  }

  switch (value) {
    case 'clear':
      expression = '';
      lastResult = null;
      isCalculated = false;
      break;
    case 'backspace':
      if (expression.endsWith('mod')) {
        expression = expression.slice(0, -3);
      } else if (expression.endsWith('sin(') || expression.endsWith('cos(') || expression.endsWith('tan(') || expression.endsWith('log(') || expression.endsWith('abs(') || expression.endsWith('fact(')) {
        expression = expression.slice(0, -4);
      } else if (expression.endsWith('sqrt(')) {
        expression = expression.slice(0, -5);
      } else if (expression.endsWith('ln(')) {
        expression = expression.slice(0, -3);
      } else {
        expression = expression.slice(0, -1);
      }
      break;
    case 'percent':
      // Division by 100 on the active number token
      applyPercent();
      break;
    case 'decimal':
      appendDecimal();
      break;
    case 'add': appendOperator('+'); break;
    case 'subtract': appendOperator('-'); break;
    case 'multiply': appendOperator('*'); break;
    case 'divide': appendOperator('/'); break;
    case 'power': appendOperator('^'); break;
    case 'mod': appendOperator('mod'); break;
    
    // Scientific functions
    case 'sin': appendFunction('sin('); break;
    case 'cos': appendFunction('cos('); break;
    case 'tan': appendFunction('tan('); break;
    case 'log': appendFunction('log('); break;
    case 'ln': appendFunction('ln('); break;
    case 'sqrt': appendFunction('sqrt('); break;
    case 'abs': appendFunction('abs('); break;
    case 'open-paren': expression += '('; break;
    case 'close-paren': expression += ')'; break;
    case 'pi': expression += 'pi'; break;
    case 'e': expression += 'e'; break;
    
    case 'fact':
      // Append factorial symbol. We will parse it to fact() function later
      expression += '!';
      break;
    case 'inverse':
      applyInverse();
      break;
    case 'deg-rad':
      angleMode = angleMode === 'DEG' ? 'RAD' : 'DEG';
      degRadBtn.textContent = angleMode;
      break;
    case 'calculate':
      evaluateExpression();
      break;
    default:
      // Numeric values
      if (/^[0-9]$/.test(value)) {
        expression += value;
      }
  }

  updateDisplay();
}

function appendOperator(op) {
  if (!expression) {
    if (op === '-') expression += '-'; // Negative sign start
    return;
  }
  
  const lastChar = expression.trim().slice(-1);
  const operators = ['+', '-', '*', '/', '^'];
  
  if (operators.includes(lastChar)) {
    // Replace last operator if already exists
    expression = expression.slice(0, -1) + op;
  } else if (expression.endsWith('mod')) {
    expression = expression.slice(0, -3) + op;
  } else {
    expression += op;
  }
}

function appendFunction(fnName) {
  // If the last character is a digit or pi/e, multiply implicitly
  if (expression && /[0-9pie\)]$/.test(expression.slice(-1))) {
    expression += '*';
  }
  expression += fnName;
}

function appendDecimal() {
  const activeToken = getActiveInputPiece();
  if (!activeToken.includes('.')) {
    if (activeToken === '' || /[\+\-\*\/^\(]$/.test(expression.slice(-1))) {
      expression += '0.';
    } else {
      expression += '.';
    }
  }
}

function applyPercent() {
  const activeToken = getActiveInputPiece();
  if (activeToken && !isNaN(activeToken)) {
    const value = parseFloat(activeToken) / 100;
    expression = expression.slice(0, expression.lastIndexOf(activeToken)) + value.toString();
  }
}

function applyInverse() {
  const activeToken = getActiveInputPiece();
  if (activeToken && !isNaN(activeToken) && parseFloat(activeToken) !== 0) {
    const value = 1 / parseFloat(activeToken);
    expression = expression.slice(0, expression.lastIndexOf(activeToken)) + value.toString();
  }
}

// Evaluation Engine
function evaluateExpression() {
  if (!expression) return;
  
  let formattedExpr = expression;
  
  try {
    // 1. Balance Parentheses if unbalanced
    let openCount = (formattedExpr.match(/\(/g) || []).length;
    let closeCount = (formattedExpr.match(/\)/g) || []).length;
    while (openCount > closeCount) {
      formattedExpr += ')';
      closeCount++;
    }

    // 2. Preprocess implicit multiplication (e.g. 2pi -> 2*pi, 2(3+4) -> 2*(3+4))
    formattedExpr = formattedExpr
      .replace(/(\d+)(pi|e|\()/g, '$1*$2')
      .replace(/(pi|e|\))(\d+)/g, '$1*$2')
      .replace(/\)(pi|e|\()/g, ')*$1')
      .replace(/(pi|e)(pi|e|\()/g, '$1*$2');

    // 3. Preprocess factorials (e.g. 5! -> fact(5))
    // Matches single digits, decimals, or pi/e followed by !
    // Let's do a simple regex mapping for simple numbers:
    // (We also handle parentheses by doing a matching recursion or simplified regex)
    formattedExpr = formatFactorials(formattedExpr);

    // 4. Translate mathematical tokens to local MathCtx equivalents
    // Protect constant variables
    formattedExpr = formattedExpr.replace(/\bpi\b/g, 'pi');
    formattedExpr = formattedExpr.replace(/\be\b/g, 'e');
    // Replace mod with '%'
    formattedExpr = formattedExpr.replace(/\bmod\b/g, '%');
    // Replace ^ with '**'
    formattedExpr = formattedExpr.replace(/\^/g, '**');

    // 5. Evaluate Expression using Function Constructor in a controlled sandbox context
    // We restrict global variable access by passing only safe variables as keys
    const contextKeys = Object.keys(MathCtx);
    const contextValues = Object.values(MathCtx);
    
    // Safety check: verify expression contains only allowed mathematical characters/words
    const safeRegex = /^[0-9a-zA-Z\s\+\-\*\/\%\(\)\.\!\,\*]+$/;
    if (!safeRegex.test(formattedExpr.replace(/\*\*/g, '*'))) {
      throw new Error('Invalid Character');
    }

    // Dynamic function evaluation
    const evaluator = new Function(...contextKeys, `return (${formattedExpr});`);
    const result = evaluator(...contextValues);

    if (isNaN(result) || result === null) {
      throw new Error('Invalid Input');
    }

    lastResult = result;
    saveHistory(expression, lastResult);
    isCalculated = true;
    
  } catch (err) {
    console.error('Eval error:', err);
    lastResult = NaN;
    isCalculated = true;
  }
}

// Transform `X!` to `fact(X)`
function formatFactorials(expr) {
  // Regex to match a number or group followed by '!'
  // Note: Simple regex matches: (\d+\.?\d*|pi|e)\!
  // To handle parenthesized expression factorial like (2+3)!, we need a deeper parser, 
  // but for a web calculator, transforming basic number/constant factorials is usually sufficient.
  let regex = /(\b\d+(?:\.\d+)?\b|\bpi\b|\be\b)\!/g;
  while (regex.test(expr)) {
    expr = expr.replace(regex, 'fact($1)');
  }
  
  // Also handle (expression)!
  // A simple balancer for bracket factorial
  let parenRegex = /\(([^()]+)\)\!/g;
  while (parenRegex.test(expr)) {
    expr = expr.replace(parenRegex, 'fact($1)');
  }
  
  return expr;
}

// 4. History Management
function saveHistory(expr, res) {
  if (isNaN(res)) return; // Don't save errors
  
  const formattedRes = formatResult(res);
  
  // Format operators for storage
  let savedExpr = expr
    .replace(/\*/g, ' × ')
    .replace(/\//g, ' ÷ ')
    .replace(/\+/g, ' + ')
    .replace(/-/g, ' − ')
    .replace(/\^/g, ' ^ ')
    .replace(/mod/g, ' mod ');

  const item = { expression: savedExpr, result: formattedRes };
  
  // Prepend to history
  history.unshift(item);
  
  // Limit history items to 30
  if (history.length > 30) history.pop();
  
  localStorage.setItem('calc_history', JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
  if (history.length === 0) {
    historyList.innerHTML = '<div class="empty-history">기록이 없습니다.</div>';
    return;
  }
  
  historyList.innerHTML = '';
  history.forEach((item, index) => {
    const div = document.createElement('div');
    div.className = 'history-item';
    div.innerHTML = `
      <div class="hist-expr">${item.expression}</div>
      <div class="hist-res">${item.result}</div>
    `;
    div.addEventListener('click', () => {
      // Load selected history result back to input
      expression = item.result;
      isCalculated = false;
      lastResult = null;
      updateDisplay();
      closeHistoryPanel();
    });
    historyList.appendChild(div);
  });
}

function clearHistory() {
  history = [];
  localStorage.removeItem('calc_history');
  renderHistory();
}

function closeHistoryPanel() {
  historyPanel.classList.remove('active');
  toggleHistoryBtn.classList.remove('active-state');
}

// 5. Event Listeners
function setupEventListeners() {
  // Calculator Buttons Click
  document.querySelectorAll('.calc-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      // Find button value or action
      const value = btn.textContent.trim();
      const action = btn.dataset.action;
      
      if (action) {
        handleInput(action);
      } else {
        handleInput(value);
      }
    });
  });

  // Toggle Panels (Scientific)
  toggleSciBtn.addEventListener('click', () => {
    const isActive = calculator.classList.toggle('scientific-active');
    toggleSciBtn.classList.toggle('active-state', isActive);
  });

  // Toggle History Panel
  toggleHistoryBtn.addEventListener('click', () => {
    const isActive = historyPanel.classList.toggle('active');
    toggleHistoryBtn.classList.toggle('active-state', isActive);
  });

  // Close history panel when clicking outside
  document.addEventListener('click', (e) => {
    if (!historyPanel.contains(e.target) && !toggleHistoryBtn.contains(e.target) && historyPanel.classList.contains('active')) {
      closeHistoryPanel();
    }
  });

  // Clear History
  clearHistoryBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    clearHistory();
  });

  // Toggle Theme
  toggleThemeBtn.addEventListener('click', toggleTheme);

  // Keyboard Listeners
  document.addEventListener('keydown', handleKeyboardInput);
}

// 6. Keyboard Binding
function handleKeyboardInput(e) {
  const key = e.key;
  
  if (key >= '0' && key <= '9') {
    handleInput(key);
  } else if (key === '.') {
    handleInput('decimal');
  } else if (key === '+') {
    handleInput('add');
  } else if (key === '-') {
    handleInput('subtract');
  } else if (key === '*' || key === 'x' || key === 'X') {
    handleInput('multiply');
  } else if (key === '/') {
    handleInput('divide');
  } else if (key === '%') {
    handleInput('percent');
  } else if (key === '^') {
    handleInput('power');
  } else if (key === '(') {
    handleInput('open-paren');
  } else if (key === ')') {
    handleInput('close-paren');
  } else if (key === '!') {
    handleInput('fact');
  } else if (key === 'Enter' || key === '=') {
    e.preventDefault();
    handleInput('calculate');
  } else if (key === 'Backspace') {
    handleInput('backspace');
  } else if (key === 'Escape' || key === 'c' || key === 'C') {
    handleInput('clear');
  }
}

// Start app
document.addEventListener('DOMContentLoaded', init);
// Run init immediately in case DOM is already loaded
if (document.readyState === 'interactive' || document.readyState === 'complete') {
  init();
}
