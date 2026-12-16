
document.addEventListener("DOMContentLoaded", async function () {
  const container = document.getElementById("economic-explorer");

  if (!container) return;

  const csvPath = new URL(
    "images/economic_indicator_explorer.csv",
    window.location.href
  );

  const response = await fetch(csvPath);

  if (!response.ok) {
    container.innerHTML = "<p>Unable to load the economic indicator data.</p>";
    return;
  }

  const csvText = await response.text();

  function parseCSV(text) {
    const lines = text.trim().split(/\r?\n/);
    const headers = lines[0].split(",").map(value =>
      value.replace(/^"|"$/g, "")
    );

    return lines.slice(1).map(line => {
      const values = line.split(",");
      const row = {};

      headers.forEach((header, i) => {
        const value = values[i].replace(/^"|"$/g, "");
        row[header] = value === "" ? null : value;
      });

      return row;
    });
  }

  const data = parseCSV(csvText);

  const indicators = {
    us_cpi_yoy: "US CPI inflation",
    policy_uncertainty: "Economic policy uncertainty",
    gold_change_pct: "Gold price changes",
    ppi_yoy: "US PPI inflation",
    usdcad_change_pct: "USD/CAD exchange-rate changes",
    inflation_expectations: "Inflation expectations"
  };

  const indexes = {
    dow_return: "Dow Jones",
    sp500_return: "S&P 500",
    nasdaq_return: "Nasdaq Composite"
  };

  const indexColours = {
    dow_return: "#4385f5",
    sp500_return: "#9470c2",
    nasdaq_return: "#36a99a"
  };

  const periodLabels = {
    "Historical training period": "Historical training period (1989–2020)",
    "Out-of-sample period": "Out-of-sample testing period (2020–2026)"
  };

  container.innerHTML = `
    <div class="explorer-controls">
      <label>
        Time period
        <select id="explorer-period">
          <option value="Historical training period">
            Historical training period (1989–2020)
          </option>
          <option value="Out-of-sample period">
            Out-of-sample testing period (2020–2026)
          </option>
        </select>
      </label>

      <label>
        Stock market index
        <select id="explorer-index">
          <option value="dow_return">Dow Jones</option>
          <option value="sp500_return">S&P 500</option>
          <option value="nasdaq_return">Nasdaq Composite</option>
        </select>
      </label>

      <label>
        Economic indicator
        <select id="explorer-indicator">
          <option value="us_cpi_yoy">US CPI inflation</option>
          <option value="policy_uncertainty">Economic policy uncertainty</option>
          <option value="gold_change_pct">Gold price changes</option>
          <option value="ppi_yoy">US PPI inflation</option>
          <option value="usdcad_change_pct">USD/CAD exchange-rate changes</option>
          <option value="inflation_expectations">Inflation expectations</option>
        </select>
      </label>
    </div>

    <div id="explorer-chart" style="width:100%; min-height:480px;"></div>

    <div class="explorer-statistics">
      <div>
        <span>Correlation coefficient</span>
        <strong id="explorer-correlation">—</strong>
      </div>
      <div>
        <span>Observations</span>
        <strong id="explorer-count">—</strong>
      </div>
      <div>
        <span>Relationship</span>
        <strong id="explorer-strength">—</strong>
      </div>
    </div>

    <p id="explorer-interpretation" class="explorer-interpretation"></p>
  `;

  function pearsonCorrelation(x, y) {
    const meanX = x.reduce((a, b) => a + b, 0) / x.length;
    const meanY = y.reduce((a, b) => a + b, 0) / y.length;

    let numerator = 0;
    let sumX = 0;
    let sumY = 0;

    for (let i = 0; i < x.length; i++) {
      numerator += (x[i] - meanX) * (y[i] - meanY);
      sumX += Math.pow(x[i] - meanX, 2);
      sumY += Math.pow(y[i] - meanY, 2);
    }

    return numerator / Math.sqrt(sumX * sumY);
  }

  function updateExplorer() {
    const period = document.getElementById("explorer-period").value;
    const index = document.getElementById("explorer-index").value;
    const indicator = document.getElementById("explorer-indicator").value;

    const selectedData = data.filter(row => {
      return row.period === period &&
        row[indicator] !== null &&
        row[index] !== null &&
        Number.isFinite(Number(row[indicator])) &&
        Number.isFinite(Number(row[index]));
    });

    const x = selectedData.map(row => Number(row[indicator]));
    const y = selectedData.map(row => Number(row[index]));
    const dates = selectedData.map(row => row.target_month);

    const count = x.length;

    document.getElementById("explorer-count").textContent = count;

    if (count < 3) {
      document.getElementById("explorer-interpretation").textContent =
        "There are not enough complete observations to calculate a relationship.";
      return;
    }

    const correlation = pearsonCorrelation(x, y);

    const meanX = x.reduce((a, b) => a + b, 0) / count;
    const meanY = y.reduce((a, b) => a + b, 0) / count;

    const slope = x.reduce(
      (sum, value, i) => sum + (value - meanX) * (y[i] - meanY),
      0
    ) / x.reduce(
      (sum, value) => sum + Math.pow(value - meanX, 2),
      0
    );

    const intercept = meanY - slope * meanX;

    const minX = Math.min(...x);
    const maxX = Math.max(...x);

    const lineX = [minX, maxX];
    const lineY = lineX.map(value => intercept + slope * value);

    const strength = Math.abs(correlation);

    let description;

    if (strength < 0.1) {
      description = "Very weak linear relationship";
    } else if (strength < 0.3) {
      description = "Weak linear relationship";
    } else if (strength < 0.5) {
      description = "Moderate linear relationship";
    } else {
      description = "Strong linear relationship";
    }

    const direction = correlation > 0
      ? "positive"
      : correlation < 0
        ? "negative"
        : "no";

    document.getElementById("explorer-correlation").textContent =
      correlation.toFixed(3);

    document.getElementById("explorer-strength").textContent =
      description;

    document.getElementById("explorer-interpretation").textContent =
      `${periodLabels[period]}. The correlation indicates a ${direction} linear association between ${indicators[indicator]} and ${indexes[index]} monthly returns. This describes an observed relationship and does not establish causation or demonstrate forecasting ability.`;

    Plotly.newPlot(
      "explorer-chart",
      [
        {
          x: x,
          y: y,
          text: dates,
          type: "scatter",
          mode: "markers",
          name: "Monthly observations",
          marker: {
            color: indexColours[index],
            size: 7,
            opacity: 0.7
          },
          hovertemplate:
            "Month: %{text}<br>" +
            indicators[indicator] + ": %{x:.2f}<br>" +
            indexes[index] + " return: %{y:.2f}%<extra></extra>"
        },
        {
          x: lineX,
          y: lineY,
          type: "scatter",
          mode: "lines",
          name: "Linear trend",
          line: {
            color: "#ff806e",
            width: 2
          },
          hoverinfo: "skip"
        }
      ],
      {
        title: {
          text: `<b>${indexes[index]} returns and ${indicators[indicator]}</b>`,
          x: 0.03,
          xanchor: "left"
        },
        xaxis: {
          title: indicators[indicator],
          zeroline: false
        },
        yaxis: {
          title: "Monthly stock-market return (%)",
          zeroline: true
        },
        hovermode: "closest",
        legend: {
          orientation: "h",
          x: 0.5,
          xanchor: "center",
          y: -0.2
        },
        margin: {
          l: 65,
          r: 25,
          t: 80,
          b: 90
        }
      },
      {
        responsive: true,
        displaylogo: false
      }
    );
  }

  document.getElementById("explorer-period")
    .addEventListener("change", updateExplorer);

  document.getElementById("explorer-index")
    .addEventListener("change", updateExplorer);

  document.getElementById("explorer-indicator")
    .addEventListener("change", updateExplorer);

  updateExplorer();
});
