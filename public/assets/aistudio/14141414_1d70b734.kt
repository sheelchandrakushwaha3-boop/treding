package com.tradepro.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Navy = Color(0xFF101B2D)
private val Blue = Color(0xFF2563EB)
private val Page = Color(0xFFF3F6FB)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { TradeProApp() }
    }
}

@Composable
fun TradeProApp() {
    var selected by remember { mutableStateOf("Home") }
    MaterialTheme {
        Scaffold(
            bottomBar = {
                NavigationBar {
                    listOf("Home", "Watchlist", "Orders", "Portfolio", "Profile").forEach {
                        NavigationBarItem(
                            selected = selected == it,
                            onClick = { selected = it },
                            icon = { Text(it.take(1)) },
                            label = { Text(it) }
                        )
                    }
                }
            },
            containerColor = Page
        ) { padding ->
            LazyColumn(
                modifier = Modifier.fillMaxSize().padding(padding).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                item {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Column {
                            Text("TRADE PRO", color = Navy, fontSize = 24.sp, fontWeight = FontWeight.Bold)
                            Text("Your market. Your control.", color = Color.Gray)
                        }
                        Surface(color = Color(0xFFE0F2FE), shape = RoundedCornerShape(20.dp)) {
                            Text(" DEMO ", color = Blue, modifier = Modifier.padding(10.dp), fontWeight = FontWeight.Bold)
                        }
                    }
                }
                item {
                    Card(colors = CardDefaults.cardColors(containerColor = Navy), shape = RoundedCornerShape(20.dp)) {
                        Column(Modifier.fillMaxWidth().padding(18.dp)) {
                            Text("MARKET OVERVIEW", color = Color.LightGray)
                            Spacer(Modifier.height(8.dp))
                            Text("NIFTY 50", color = Color.White)
                            Text("— — —", color = Color.White, fontSize = 32.sp, fontWeight = FontWeight.Bold)
                            Text("Live market feed not connected", color = Color(0xFF93C5FD))
                        }
                    }
                }
                item { Text(selected.uppercase(), color = Navy, fontSize = 18.sp, fontWeight = FontWeight.Bold) }
                item { MarketRow("NIFTY 50", "Index data unavailable", "—") }
                item { MarketRow("SENSEX", "Index data unavailable", "—") }
                item { MarketRow("BANK NIFTY", "Index data unavailable", "—") }
                item {
                    Card(shape = RoundedCornerShape(16.dp)) {
                        Column(Modifier.padding(16.dp)) {
                            Text("Trading access", fontWeight = FontWeight.Bold, fontSize = 18.sp)
                            Spacer(Modifier.height(6.dp))
                            Text("Broker login and order placement will be enabled after secure server-side broker API integration.")
                            Spacer(Modifier.height(10.dp))
                            Button(onClick = { selected = "Watchlist" }) { Text("Open Watchlist") }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MarketRow(name: String, detail: String, value: String) {
    Card(shape = RoundedCornerShape(14.dp)) {
        Row(Modifier.fillMaxWidth().padding(16.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Column {
                Text(name, color = Navy, fontWeight = FontWeight.SemiBold)
                Text(detail, color = Color.Gray, fontSize = 12.sp)
            }
            Text(value, color = Navy, fontWeight = FontWeight.Bold)
        }
    }
}
