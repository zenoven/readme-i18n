import './App.css';

function App() {
  const extensionName = browser.i18n.getMessage('extensionName') || 'README i18n';
  const description =
    browser.i18n.getMessage('extensionDescription') ||
    'Show the best localized README on GitHub repository pages.';

  return (
    <main className="popup">
      <div className="mark" aria-hidden="true">
        R
      </div>
      <div>
        <h1>{extensionName}</h1>
        <p>{description}</p>
      </div>
      <div className="status">
        <span className="dot" aria-hidden="true" />
        <span>Active on GitHub repository pages</span>
      </div>
    </main>
  );
}

export default App;
