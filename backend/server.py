from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, date
import yfinance as yf
import asyncio
from apscheduler.schedulers.asyncio import AsyncIOScheduler
import json
import google.generativeai as genai
import random

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Global scheduler
scheduler = AsyncIOScheduler()

# Configure Gemini
genai.configure(api_key=os.environ.get('GEMINI_API_KEY'))
model = genai.GenerativeModel('gemini-2.0-flash')

# Pydantic Models
class Portfolio(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    total_value: float
    cash_balance: float
    holdings_value: float
    daily_pnl: float
    daily_pnl_percent: float
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Trade(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    symbol: str
    action: str  # BUY or SELL
    quantity: int
    price: float
    total_amount: float
    reason: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    ai_analysis: Optional[str] = None

class Holding(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    symbol: str
    quantity: int
    avg_price: float
    current_price: float
    total_value: float
    pnl: float
    pnl_percent: float
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StockData(BaseModel):
    symbol: str
    current_price: float
    change: float
    change_percent: float
    volume: int
    market_cap: Optional[float] = None
    pe_ratio: Optional[float] = None

# NIFTY 50 stocks list
NIFTY_50_STOCKS = [
    "RELIANCE.NS", "TCS.NS", "HDFCBANK.NS", "INFY.NS", "ICICIBANK.NS",
    "HINDUNILVR.NS", "ITC.NS", "SBIN.NS", "BHARTIARTL.NS", "ASIANPAINT.NS",
    "MARUTI.NS", "BAJFINANCE.NS", "M&M.NS", "LT.NS", "TECHM.NS",
    "HCLTECH.NS", "WIPRO.NS", "NESTLEIND.NS", "ULTRACEMCO.NS", "KOTAKBANK.NS",
    "TITAN.NS", "SUNPHARMA.NS", "ONGC.NS", "NTPC.NS", "POWERGRID.NS",
    "BAJAJFINSV.NS", "DIVISLAB.NS", "HDFCLIFE.NS", "AXISBANK.NS", "ADANIENT.NS",
    "TATAMOTORS.NS", "TATASTEEL.NS", "COALINDIA.NS", "INDUSINDBK.NS", "BRITANNIA.NS",
    "EICHERMOT.NS", "BAJAJ-AUTO.NS", "DRREDDY.NS", "APOLLOHOSP.NS", "CIPLA.NS",
    "GRASIM.NS", "JSWSTEEL.NS", "HEROMOTOCO.NS", "UPL.NS", "TATACONSUM.NS",
    "SBILIFE.NS", "HINDALCO.NS", "BPCL.NS", "LTIM.NS", "ADANIPORTS.NS"
]

# Helper functions
def prepare_for_mongo(data):
    """Convert data for MongoDB storage"""
    if isinstance(data, dict):
        for key, value in data.items():
            if isinstance(value, datetime):
                data[key] = value.isoformat()
            elif isinstance(value, date):
                data[key] = value.isoformat()
    return data

def parse_from_mongo(item):
    """Parse data from MongoDB"""
    if isinstance(item, dict):
        for key, value in item.items():
            if isinstance(value, str) and 'T' in value:
                try:
                    item[key] = datetime.fromisoformat(value.replace('Z', '+00:00'))
                except:
                    pass
    return item

async def get_stock_data(symbol: str) -> Dict[str, Any]:
    """Fetch real-time stock data from Yahoo Finance"""
    try:
        ticker = yf.Ticker(symbol)
        info = ticker.info
        hist = ticker.history(period="1d")
        
        if hist.empty:
            return None
            
        current_price = hist['Close'].iloc[-1]
        prev_close = info.get('previousClose', current_price)
        change = current_price - prev_close
        change_percent = (change / prev_close) * 100 if prev_close else 0
        
        return {
            "symbol": symbol,
            "current_price": round(current_price, 2),
            "change": round(change, 2),
            "change_percent": round(change_percent, 2),
            "volume": info.get('volume', 0),
            "market_cap": info.get('marketCap'),
            "pe_ratio": info.get('trailingPE')
        }
    except Exception as e:
        logging.error(f"Error fetching data for {symbol}: {str(e)}")
        return None

async def get_portfolio_summary():
    """Get current portfolio summary"""
    try:
        # Get cash balance (latest portfolio record)
        portfolio_data = await db.portfolio.find().sort("updated_at", -1).limit(1).to_list(1)
        cash_balance = 100000.0  # Default starting amount
        
        if portfolio_data:
            cash_balance = portfolio_data[0].get('cash_balance', 100000.0)
        
        # Get current holdings
        holdings = await db.holdings.find().to_list(None)
        holdings_value = 0.0
        
        # Calculate current holdings value
        for holding in holdings:
            if holding['quantity'] > 0:
                stock_data = await get_stock_data(holding['symbol'])
                if stock_data:
                    current_value = holding['quantity'] * stock_data['current_price']
                    holdings_value += current_value
                    
                    # Update holding with current price
                    await db.holdings.update_one(
                        {"symbol": holding['symbol']},
                        {"$set": {
                            "current_price": stock_data['current_price'],
                            "total_value": current_value,
                            "pnl": current_value - (holding['quantity'] * holding['avg_price']),
                            "pnl_percent": ((current_value - (holding['quantity'] * holding['avg_price'])) / (holding['quantity'] * holding['avg_price'])) * 100 if holding['avg_price'] > 0 else 0,
                            "updated_at": datetime.now(timezone.utc).isoformat()
                        }}
                    )
        
        total_value = cash_balance + holdings_value
        
        # Calculate daily P&L
        yesterday_portfolio = await db.portfolio.find().sort("updated_at", -1).skip(1).limit(1).to_list(1)
        daily_pnl = 0.0
        daily_pnl_percent = 0.0
        
        if yesterday_portfolio:
            prev_value = yesterday_portfolio[0].get('total_value', 100000.0)
            daily_pnl = total_value - prev_value
            daily_pnl_percent = (daily_pnl / prev_value) * 100 if prev_value > 0 else 0
        
        return {
            "total_value": round(total_value, 2),
            "cash_balance": round(cash_balance, 2),
            "holdings_value": round(holdings_value, 2),
            "daily_pnl": round(daily_pnl, 2),
            "daily_pnl_percent": round(daily_pnl_percent, 2)
        }
    except Exception as e:
        logging.error(f"Error calculating portfolio summary: {str(e)}")
        return {
            "total_value": 100000.0,
            "cash_balance": 100000.0,
            "holdings_value": 0.0,
            "daily_pnl": 0.0,
            "daily_pnl_percent": 0.0
        }

async def execute_trade(symbol: str, action: str, quantity: int, reason: str):
    """Execute a trade and update portfolio"""
    try:
        stock_data = await get_stock_data(symbol)
        if not stock_data:
            return False
            
        price = stock_data['current_price']
        total_amount = quantity * price
        
        # Get current cash balance
        portfolio = await get_portfolio_summary()
        cash_balance = portfolio['cash_balance']
        
        if action == "BUY":
            if total_amount > cash_balance:
                return False  # Insufficient funds
                
            # Deduct cash
            new_cash_balance = cash_balance - total_amount
            
            # Update holdings
            existing_holding = await db.holdings.find_one({"symbol": symbol})
            if existing_holding:
                # Update existing holding
                new_quantity = existing_holding['quantity'] + quantity
                new_avg_price = ((existing_holding['quantity'] * existing_holding['avg_price']) + total_amount) / new_quantity
                
                await db.holdings.update_one(
                    {"symbol": symbol},
                    {"$set": {
                        "quantity": new_quantity,
                        "avg_price": new_avg_price,
                        "current_price": price,
                        "total_value": new_quantity * price,
                        "updated_at": datetime.now(timezone.utc).isoformat()
                    }}
                )
            else:
                # Create new holding
                holding = Holding(
                    symbol=symbol,
                    quantity=quantity,
                    avg_price=price,
                    current_price=price,
                    total_value=total_amount,
                    pnl=0.0,
                    pnl_percent=0.0
                )
                await db.holdings.insert_one(prepare_for_mongo(holding.dict()))
                
        elif action == "SELL":
            # Check if we have the holding
            existing_holding = await db.holdings.find_one({"symbol": symbol})
            if not existing_holding or existing_holding['quantity'] < quantity:
                return False  # Insufficient holdings
                
            # Add cash
            new_cash_balance = cash_balance + total_amount
            
            # Update holdings
            new_quantity = existing_holding['quantity'] - quantity
            if new_quantity == 0:
                await db.holdings.delete_one({"symbol": symbol})
            else:
                await db.holdings.update_one(
                    {"symbol": symbol},
                    {"$set": {
                        "quantity": new_quantity,
                        "total_value": new_quantity * price,
                        "updated_at": datetime.now(timezone.utc).isoformat()
                    }}
                )
        
        # Record the trade
        trade = Trade(
            symbol=symbol,
            action=action,
            quantity=quantity,
            price=price,
            total_amount=total_amount,
            reason=reason
        )
        await db.trades.insert_one(prepare_for_mongo(trade.dict()))
        
        # Update portfolio
        updated_portfolio = await get_portfolio_summary()
        updated_portfolio['cash_balance'] = new_cash_balance
        updated_portfolio['total_value'] = new_cash_balance + updated_portfolio['holdings_value']
        
        portfolio_record = Portfolio(**updated_portfolio)
        await db.portfolio.insert_one(prepare_for_mongo(portfolio_record.dict()))
        
        return True
        
    except Exception as e:
        logging.error(f"Error executing trade: {str(e)}")
        return False

# API Routes
@api_router.get("/portfolio")
async def get_portfolio():
    """Get current portfolio summary"""
    portfolio = await get_portfolio_summary()
    return portfolio

@api_router.get("/trades")
async def get_trades():
    """Get all trades"""
    trades = await db.trades.find().sort("timestamp", -1).to_list(None)
    return [parse_from_mongo(trade) for trade in trades]

@api_router.get("/holdings")
async def get_holdings():
    """Get current holdings"""
    holdings = await db.holdings.find({"quantity": {"$gt": 0}}).to_list(None)
    return [parse_from_mongo(holding) for holding in holdings]

@api_router.get("/portfolio-history")
async def get_portfolio_history():
    """Get portfolio value history"""
    history = await db.portfolio.find().sort("updated_at", 1).to_list(None)
    return [parse_from_mongo(record) for record in history]

@api_router.get("/market-data/{symbol}")
async def get_market_data(symbol: str):
    """Get real-time market data for a symbol"""
    data = await get_stock_data(symbol)
    if not data:
        raise HTTPException(status_code=404, detail="Stock data not found")
    return data

@api_router.post("/manual-trade")
async def manual_trade(symbol: str, action: str, quantity: int, reason: str = "Manual trade"):
    """Execute a manual trade"""
    success = await execute_trade(symbol, action, quantity, reason)
    if success:
        return {"status": "success", "message": "Trade executed successfully"}
    else:
        return {"status": "error", "message": "Trade execution failed"}

@api_router.post("/initialize-portfolio")
async def initialize_portfolio():
    """Initialize portfolio with starting balance"""
    try:
        # Check if portfolio already exists
        existing = await db.portfolio.find().limit(1).to_list(1)
        if existing:
            return {"status": "error", "message": "Portfolio already initialized"}
        
        # Create initial portfolio record
        initial_portfolio = Portfolio(
            total_value=100000.0,
            cash_balance=100000.0,
            holdings_value=0.0,
            daily_pnl=0.0,
            daily_pnl_percent=0.0
        )
        await db.portfolio.insert_one(prepare_for_mongo(initial_portfolio.dict()))
        
        return {"status": "success", "message": "Portfolio initialized with ₹1,00,000"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    """Initialize the application"""
    logger.info("Starting AI Financial Advisor API")
    
@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()