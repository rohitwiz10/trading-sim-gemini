import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  AppBar,
  Toolbar,
  Typography,
  Container,
  Grid,
  Card,
  CardContent,
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  CircularProgress,
  Button,
  ThemeProvider,
  createTheme,
  CssBaseline,
  Avatar,
  Divider,
  LinearProgress,
  IconButton,
  Badge
} from '@mui/material';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area
} from 'recharts';
import { 
  TrendingUp, 
  TrendingDown, 
  AccountBalance, 
  ShowChart, 
  AutoGraph,
  CurrencyRupee,
  TrendingFlat,
  Refresh,
  Timeline,
  PieChart as PieChartIcon,
  Analytics,
  SmartToy
} from '@mui/icons-material';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Professional fintech theme
const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#0052cc',
      light: '#4285f4',
      dark: '#003d99',
      contrastText: '#ffffff',
    },
    secondary: {
      main: '#ff6b35',
      light: '#ff8a65',
      dark: '#e64a19',
    },
    success: {
      main: '#00c851',
      light: '#69f0ae',
      dark: '#00695c',
    },
    error: {
      main: '#ff3547',
      light: '#ff5722',
      dark: '#c62828',
    },
    warning: {
      main: '#ffbb33',
      light: '#ffc947',
      dark: '#ff8f00',
    },
    background: {
      default: '#f8fafc',
      paper: '#ffffff',
    },
    text: {
      primary: '#1e293b',
      secondary: '#64748b',
    },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h4: {
      fontWeight: 700,
      fontSize: '2rem',
      letterSpacing: '-0.01em',
    },
    h5: {
      fontWeight: 600,
      fontSize: '1.5rem',
      letterSpacing: '-0.01em',
    },
    h6: {
      fontWeight: 600,
      fontSize: '1.25rem',
      letterSpacing: '-0.01em',
    },
    subtitle1: {
      fontWeight: 500,
      fontSize: '1rem',
    },
    body1: {
      fontSize: '0.875rem',
      lineHeight: 1.5,
    },
    body2: {
      fontSize: '0.75rem',
      lineHeight: 1.4,
    },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiCard: {
      styleOverrides: {
        root: {
          boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
          border: '1px solid #e2e8f0',
          '&:hover': {
            boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
            transform: 'translateY(-1px)',
            transition: 'all 0.2s ease-in-out',
          },
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 600,
          borderRadius: 8,
          boxShadow: 'none',
          '&:hover': {
            boxShadow: '0 4px 12px rgb(0 0 0 / 0.15)',
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
          letterSpacing: '0.01em',
        },
      },
    },
  },
});

const COLORS = ['#0052cc', '#00c851', '#ff6b35', '#ffbb33', '#9c27b0', '#e91e63', '#00bcd4', '#795548'];

function App() {
  const [portfolio, setPortfolio] = useState(null);
  const [trades, setTrades] = useState([]);
  const [holdings, setHoldings] = useState([]);
  const [portfolioHistory, setPortfolioHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      const [portfolioRes, tradesRes, holdingsRes, historyRes] = await Promise.all([
        axios.get(`${API}/portfolio`),
        axios.get(`${API}/trades`),
        axios.get(`${API}/holdings`),
        axios.get(`${API}/portfolio-history`)
      ]);

      setPortfolio(portfolioRes.data);
      setTrades(tradesRes.data);
      setHoldings(holdingsRes.data);
      setPortfolioHistory(historyRes.data);
      setError(null);
    } catch (err) {
      console.error('Error fetching data:', err);
      setError('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const initializePortfolio = async () => {
    try {
      await axios.post(`${API}/initialize-portfolio`);
      fetchData();
    } catch (err) {
      console.error('Error initializing portfolio:', err);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
    }).format(amount);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading && !portfolio) {
    return (
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
          <CircularProgress size={60} />
        </Box>
      </ThemeProvider>
    );
  }

  if (error && !portfolio) {
    return (
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Container maxWidth="md" sx={{ mt: 4 }}>
          <Card>
            <CardContent sx={{ textAlign: 'center', py: 4 }}>
              <Typography variant="h5" color="error" gutterBottom>
                Welcome to AI Portfolio Manager
              </Typography>
              <Typography variant="body1" sx={{ mb: 3 }}>
                Initialize your virtual portfolio with ₹1,00,000 to start trading
              </Typography>
              <Button
                variant="contained"
                color="primary"
                size="large"
                onClick={initializePortfolio}
                startIcon={<AccountBalance />}
              >
                Initialize Portfolio
              </Button>
            </CardContent>
          </Card>
        </Container>
      </ThemeProvider>
    );
  }

  const chartData = portfolioHistory.map(record => ({
    date: new Date(record.updated_at).toLocaleDateString('en-IN'),
    value: record.total_value,
    pnl: record.daily_pnl
  }));

  const pieData = holdings.map(holding => ({
    name: holding.symbol.replace('.NS', ''),
    value: holding.total_value,
    quantity: holding.quantity
  }));

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      
      {/* Modern Header */}
      <AppBar position="static" elevation={0} sx={{ 
        background: 'linear-gradient(135deg, #0052cc 0%, #4285f4 100%)',
        borderBottom: '1px solid rgba(255,255,255,0.1)'
      }}>
        <Toolbar sx={{ py: 1 }}>
          <Box display="flex" alignItems="center" sx={{ mr: 3 }}>
            <Avatar sx={{ 
              bgcolor: 'rgba(255,255,255,0.15)', 
              mr: 2,
              width: 40,
              height: 40
            }}>
              <SmartToy />
            </Avatar>
            <Box>
              <Typography variant="h6" component="div" sx={{ 
                fontWeight: 700,
                letterSpacing: '-0.5px'
              }}>
                AI Portfolio Manager
              </Typography>
              <Typography variant="body2" sx={{ 
                opacity: 0.8,
                fontSize: '0.75rem'
              }}>
                Powered by Gemini AI
              </Typography>
            </Box>
          </Box>
          
          <Box sx={{ flexGrow: 1 }} />
          
          <Box display="flex" alignItems="center" gap={2}>
            <Chip 
              label="NSE/BSE Live" 
              size="small" 
              sx={{ 
                bgcolor: 'rgba(255,255,255,0.15)',
                color: 'white',
                fontWeight: 600
              }}
            />
            <IconButton 
              color="inherit" 
              onClick={fetchData}
              sx={{ 
                bgcolor: 'rgba(255,255,255,0.1)',
                '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' }
              }}
            >
              <Refresh />
            </IconButton>
          </Box>
        </Toolbar>
      </AppBar>

      <Container maxWidth="xl" sx={{ py: 4 }}>
        {/* Enhanced Portfolio Summary Cards */}
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{ 
              background: 'linear-gradient(135deg, #0052cc 0%, #4285f4 100%)',
              color: 'white',
              position: 'relative',
              overflow: 'hidden'
            }}>
              <Box sx={{
                position: 'absolute',
                top: -20,
                right: -20,
                opacity: 0.1,
                transform: 'rotate(15deg)'
              }}>
                <ShowChart sx={{ fontSize: 80 }} />
              </Box>
              <CardContent sx={{ position: 'relative', zIndex: 1 }}>
                <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                  <Box>
                    <Typography variant="body2" sx={{ opacity: 0.8, mb: 1 }}>
                      Total Portfolio Value
                    </Typography>
                    <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
                      {formatCurrency(portfolio?.total_value || 0)}
                    </Typography>
                    <LinearProgress 
                      variant="determinate" 
                      value={((portfolio?.total_value || 100000) / 100000) * 100}
                      sx={{
                        bgcolor: 'rgba(255,255,255,0.2)',
                        '& .MuiLinearProgress-bar': {
                          bgcolor: 'rgba(255,255,255,0.8)'
                        }
                      }}
                    />
                  </Box>
                  <Avatar sx={{ bgcolor: 'rgba(255,255,255,0.2)', width: 48, height: 48 }}>
                    <CurrencyRupee />
                  </Avatar>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                  <Box>
                    <Typography color="textSecondary" variant="body2" sx={{ mb: 1 }}>
                      Cash Balance
                    </Typography>
                    <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
                      {formatCurrency(portfolio?.cash_balance || 0)}
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      {((portfolio?.cash_balance || 0) / (portfolio?.total_value || 1) * 100).toFixed(1)}% of portfolio
                    </Typography>
                  </Box>
                  <Avatar sx={{ bgcolor: '#e3f2fd', color: '#1976d2', width: 48, height: 48 }}>
                    <AccountBalance />
                  </Avatar>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                  <Box>
                    <Typography color="textSecondary" variant="body2" sx={{ mb: 1 }}>
                      Holdings Value
                    </Typography>
                    <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
                      {formatCurrency(portfolio?.holdings_value || 0)}
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      {((portfolio?.holdings_value || 0) / (portfolio?.total_value || 1) * 100).toFixed(1)}% invested
                    </Typography>
                  </Box>
                  <Avatar sx={{ bgcolor: '#e8f5e8', color: '#2e7d32', width: 48, height: 48 }}>
                    <Timeline />
                  </Avatar>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{
              background: portfolio?.daily_pnl >= 0 
                ? 'linear-gradient(135deg, #00c851 0%, #69f0ae 100%)'
                : 'linear-gradient(135deg, #ff3547 0%, #ff5722 100%)',
              color: 'white',
              position: 'relative',
              overflow: 'hidden'
            }}>
              <Box sx={{
                position: 'absolute',
                top: -20,
                right: -20,
                opacity: 0.1,
                transform: 'rotate(15deg)'
              }}>
                {portfolio?.daily_pnl >= 0 ? 
                  <TrendingUp sx={{ fontSize: 80 }} /> : 
                  <TrendingDown sx={{ fontSize: 80 }} />
                }
              </Box>
              <CardContent sx={{ position: 'relative', zIndex: 1 }}>
                <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                  <Box>
                    <Typography variant="body2" sx={{ opacity: 0.8, mb: 1 }}>
                      Daily P&L
                    </Typography>
                    <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
                      {formatCurrency(portfolio?.daily_pnl || 0)}
                    </Typography>
                    <Typography variant="h6" sx={{ opacity: 0.9 }}>
                      {portfolio?.daily_pnl_percent?.toFixed(2) || 0}%
                    </Typography>
                  </Box>
                  <Avatar sx={{ bgcolor: 'rgba(255,255,255,0.2)', width: 48, height: 48 }}>
                    {portfolio?.daily_pnl >= 0 ? <TrendingUp /> : <TrendingDown />}
                  </Avatar>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Charts */}
        <Grid container spacing={3} sx={{ mb: 3 }}>
          <Grid item xs={12} lg={8}>
            <Card elevation={3}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Portfolio Performance (30 Days)
                </Typography>
                <Box height={300}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis />
                      <Tooltip 
                        formatter={(value, name) => [formatCurrency(value), name === 'value' ? 'Portfolio Value' : 'Daily P&L']}
                      />
                      <Legend />
                      <Line 
                        type="monotone" 
                        dataKey="value" 
                        stroke="#1976d2" 
                        strokeWidth={2}
                        name="Portfolio Value"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} lg={4}>
            <Card elevation={3}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Holdings Allocation
                </Typography>
                <Box height={300}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => formatCurrency(value)} />
                    </PieChart>
                  </ResponsiveContainer>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Holdings Table */}
        <Card elevation={3} sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Current Holdings
            </Typography>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell><strong>Symbol</strong></TableCell>
                    <TableCell align="right"><strong>Quantity</strong></TableCell>
                    <TableCell align="right"><strong>Avg Price</strong></TableCell>
                    <TableCell align="right"><strong>Current Price</strong></TableCell>
                    <TableCell align="right"><strong>Total Value</strong></TableCell>
                    <TableCell align="right"><strong>P&L</strong></TableCell>
                    <TableCell align="right"><strong>P&L %</strong></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {holdings.map((holding) => (
                    <TableRow key={holding.symbol}>
                      <TableCell>
                        <strong>{holding.symbol.replace('.NS', '')}</strong>
                      </TableCell>
                      <TableCell align="right">{holding.quantity}</TableCell>
                      <TableCell align="right">{formatCurrency(holding.avg_price)}</TableCell>
                      <TableCell align="right">{formatCurrency(holding.current_price)}</TableCell>
                      <TableCell align="right">{formatCurrency(holding.total_value)}</TableCell>
                      <TableCell 
                        align="right" 
                        sx={{ color: holding.pnl >= 0 ? 'success.main' : 'error.main' }}
                      >
                        {formatCurrency(holding.pnl)}
                      </TableCell>
                      <TableCell 
                        align="right"
                        sx={{ color: holding.pnl_percent >= 0 ? 'success.main' : 'error.main' }}
                      >
                        {holding.pnl_percent?.toFixed(2)}%
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>

        {/* Recent Trades */}
        <Card elevation={3}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Recent Trades
            </Typography>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell><strong>Date</strong></TableCell>
                    <TableCell><strong>Symbol</strong></TableCell>
                    <TableCell><strong>Action</strong></TableCell>
                    <TableCell align="right"><strong>Quantity</strong></TableCell>
                    <TableCell align="right"><strong>Price</strong></TableCell>
                    <TableCell align="right"><strong>Total</strong></TableCell>
                    <TableCell><strong>Reason</strong></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {trades.slice(0, 10).map((trade) => (
                    <TableRow key={trade.id}>
                      <TableCell>{formatDate(trade.timestamp)}</TableCell>
                      <TableCell>
                        <strong>{trade.symbol.replace('.NS', '')}</strong>
                      </TableCell>
                      <TableCell>
                        <Chip 
                          label={trade.action}
                          color={trade.action === 'BUY' ? 'success' : 'error'}
                          size="small"
                        />
                      </TableCell>
                      <TableCell align="right">{trade.quantity}</TableCell>
                      <TableCell align="right">{formatCurrency(trade.price)}</TableCell>
                      <TableCell align="right">{formatCurrency(trade.total_amount)}</TableCell>
                      <TableCell>{trade.reason}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      </Container>
    </ThemeProvider>
  );
}

export default App;