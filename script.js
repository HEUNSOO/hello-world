function openTab(evt, tabName) {
    var i, tabcontent, tablinks;
    tabcontent = document.getElementsByClassName("tab-content");
    for (i = 0; i < tabcontent.length; i++) {
        tabcontent[i].style.display = "none";
    }
    tablinks = document.getElementsByClassName("tab-link");
    for (i = 0; i < tablinks.length; i++) {
        tablinks[i].className = tablinks[i].className.replace(" active", "");
    }
    document.getElementById(tabName).style.display = "block";
    evt.currentTarget.className += " active";
}

function generateRCode(variables, paths, sampleSize) {
    let model = 'model <- \'\\n';
    let measurementModel = '# Measurement Model\\n';
    let varCounter = 1;

    variables.forEach(v => {
        const items = Array.from({length: v.count}, (_, i) => `x${varCounter + i}`);
        if (v.count > 1) {
            measurementModel += `  ${v.name} =~ NA*${items[0]} + ${items.slice(1).join(' + ')}\\n`;
        } else {
            measurementModel += `  ${v.name} =~ 1*${items[0]}\\n`;
        }
        varCounter += v.count;
    });

    let structuralModel = '# Structural Model\\n';
    paths.forEach(p => {
        const sign = p.relationship === '负' ? '-' : '';
        structuralModel += `  ${p.target} ~ ${sign}${p.source}\\n`;
    });

    model += measurementModel + '\\n' + structuralModel + '\'';

    return `library(lavaan)
${model}
simulatedData <- simulateData(model, sample.nobs = ${sampleSize})
head(simulatedData)`;
}

function generateMplusCode(variables, paths) {
    let variableSection = 'VARIABLE:\\n  NAMES ARE ';
    let modelSection = 'MODEL:\\n';
    let useVars = [];
    let varCounter = 1;

    variables.forEach(v => {
        const items = Array.from({length: v.count}, (_, i) => `x${varCounter + i}`);
        modelSection += `  ${v.name} BY ${items[0]}* (${items.join(' ')});\\n`;
        useVars.push(...items);
        varCounter += v.count;
    });
    variableSection += `${useVars.join(' ')};\\n  USEVARIABLES ARE ${useVars.join(' ')};`;

    paths.forEach(p => {
        const sign = p.relationship === '负' ? '@-' : '';
        modelSection += `  ${p.target} ON ${p.source}${sign};\\n`;
    });

    return `TITLE: SEM Model Simulation
DATA: FILE IS simulated_data.dat;
${variableSection}
${modelSection}
OUTPUT: SAMPSTAT STANDARDIZED;`;
}

document.getElementById('generate-btn').addEventListener('click', function() {
    const variablesText = document.getElementById('variables').value.trim().split('\n');
    const pathsText = document.getElementById('paths').value.trim().split('\n');
    const sampleSize = document.getElementById('sample-size').value;

    const variables = variablesText.map(line => {
        const parts = line.split(/\s+/);
        return { name: parts[0], count: parseInt(parts[1], 10) || 1 };
    });

    const paths = pathsText.map(line => {
        const match = line.match(/(\S+)\s*→\s*(\S+)(?:\[(正|负)\])?/);
        return { source: match[1], target: match[2], relationship: match[3] || '正' };
    });

    // Generate and display R code
    const rCode = generateRCode(variables, paths, sampleSize);
    document.querySelector('#r-code pre code').textContent = rCode;

    // Generate and display Mplus code
    const mplusCode = generateMplusCode(variables, paths);
    document.querySelector('#mplus-code pre code').textContent = mplusCode;

    // Graph generation logic
    const elements = [];
    const nodes = new Set();
    variables.forEach(v => nodes.add(v.name));
    nodes.forEach(node => elements.push({ data: { id: node } }));

    const edges = paths.map(p => ({
        data: {
            source: p.source,
            target: p.target,
            color: p.relationship === '负' ? 'red' : 'green'
        }
    }));
    elements.push(...edges);

    cytoscape({
        container: document.getElementById('graph-container'),
        elements: elements,
        style: [
            {
                selector: 'node',
                style: { 'label': 'data(id)', 'text-valign': 'center', 'color': 'white', 'text-outline-width': 2, 'text-outline-color': '#888' }
            },
            {
                selector: 'edge',
                style: { 'width': 3, 'line-color': 'data(color)', 'target-arrow-shape': 'triangle', 'target-arrow-color': 'data(color)', 'curve-style': 'bezier' }
            }
        ],
        layout: { name: 'cose', idealEdgeLength: 100, nodeOverlap: 20, refresh: 20, fit: true, padding: 30, randomize: false, componentSpacing: 100, nodeRepulsion: 400000, edgeElasticity: 100, nestingFactor: 5, gravity: 80, numIter: 1000, initialTemp: 200, coolingFactor: 0.95, minTemp: 1.0 }
    });
});
