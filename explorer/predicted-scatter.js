
document.addEventListener("DOMContentLoaded", async function () {

  const chart = document.querySelector("[data-scatter-response]");

  if (!chart) return;

  const responseName = chart.dataset.scatterResponse;
  const chartTitle = chart.dataset.scatterTitle;

  try {

    const csvPath = new URL(
      "images/actual_vs_predicted_scatter.csv",
      window.location.href
    );

    const response = await fetch(csvPath);

    if (!response.ok) {
      throw new Error("Could not load the scatterplot data.");
    }

    const csvText = await response.text();
    const rows = csvText.trim().split(/\r?\n/);

    const headers = rows[0]
      .split(",")
      .map(header => header.replace(/^"|"$/g, ""));

    const data = rows.slice(1).map(function (row) {

      const values = row.split(",");

      return Object.fromEntries(
        headers.map((header, index) => [
          header,
          values[index].replace(/^"|"$/g, "")
        ])
      );

    });

    const indexData = data.filter(
      row => row.response === responseName
    );

    if (indexData.length === 0) {
      throw new Error("No scatterplot observations were found.");
    }

    const models = [
      "Linear (2 predictors)",
      "Linear (3 predictors)",
      "Quadratic (2 predictors)",
      "Quadratic (3 predictors)",
      "LASSO"
    ];

    const colours = [
      "#4385f5",  // Blue
      "#ff806e",  // Coral
      "#e6b94f",  // Gold
      "#9470c2",  // Purple
      "#36a99a"   // Green
    ];

    const traces = models.map(function (model, index) {

      const modelData = indexData.filter(
        row => row.model === model
      );

      return {
        x: modelData.map(row => Number(row.actual)),
        y: modelData.map(row => Number(row.predicted)),
        customdata: modelData.map(row => row.target_month),
        type: "scatter",
        mode: "markers",
        name: model,
        marker: {
          color: colours[index],
          size: 8,
          opacity: 0.8
        },
        hovertemplate:
          "Month: %{customdata}<br>" +
          "Actual return: %{x:.2f}%<br>" +
          "Predicted return: %{y:.2f}%<extra>" +
          model +
          "</extra>"
      };

    });

        const allValues = indexData.flatMap(row => [
      Number(row.actual),
      Number(row.predicted)
    ]);

    const minimum = Math.min(...allValues);
    const maximum = Math.max(...allValues);
    const padding = Math.max((maximum - minimum) * 0.025, 0.25);

    let xLower = minimum - padding;
    let xUpper = maximum + padding;
    let yLower = minimum - padding;
    let yUpper = maximum + padding;

    if (responseName === "dow_return") {
      xLower = -15;
      xUpper = 15;
      yLower = -12;
      yUpper = 5;
    } else if (responseName === "sp500_return") {
      xLower = -15;
      xUpper = 15;
      yLower = -7.5;
      yUpper = 5;
    } else if (responseName === "nasdaq_return") {
      xLower = -15;
      xUpper = 15;
      yLower = -5;
      yUpper = 25;
    }

    const diagonalStart = Math.max(xLower, yLower);
    const diagonalEnd = Math.min(xUpper, yUpper);

    const layout = {
      title: {
        text:
          "<b>" + chartTitle + "</b><br>" +
          "<sup style='color:#777777;'>" +
          "Each point represents one monthly forecast. " +
          "The dashed line indicates perfect prediction." +
          "</sup>",
        x: 0.03,
        xanchor: "left"
      },
      height: 600,
      margin: {
        l: 65,
        r: 30,
        t: 105,
        b: 110
      },
            xaxis: {
        title: "Actual monthly return (%)",
        range: [xLower, xUpper],
        zeroline: true
      },
      yaxis: {
        title: "Predicted monthly return (%)",
        range: [yLower, yUpper],
        zeroline: true
      },
      shapes: [{
        type: "line",
          x0: diagonalStart,
          y0: diagonalStart,
          x1: diagonalEnd,
          y1: diagonalEnd,
        line: {
          color: "#555555",
          width: 2,
          dash: "dash"
        }
      }],
      legend: {
        orientation: "h",
        x: 0.5,
        xanchor: "center",
        y: -0.22,
        yanchor: "top"
      },
      hovermode: "closest"
    };

    const config = {
      responsive: true,
      displaylogo: false
    };

    await Plotly.newPlot(chart, traces, layout, config);

  } catch (error) {

    console.error("Scatterplot error:", error);

    chart.textContent =
      "The interactive scatterplot could not be loaded.";

  }

});
