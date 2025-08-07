import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Form, Button, Tabs, Tab, Spinner, Alert } from 'react-bootstrap';
import axios from 'axios';
import { FaPlay, FaTrash } from 'react-icons/fa';
import Editor from '@monaco-editor/react';
import SyntaxHighlighter from 'react-syntax-highlighter';
import { docco } from 'react-syntax-highlighter/dist/esm/styles/hljs';
import 'bootstrap/dist/css/bootstrap.min.css';
import './App.css';

function App() {
  // Request states
  const [url, setUrl] = useState('');
  const [method, setMethod] = useState('GET');
  const [headers, setHeaders] = useState('{\n  "Content-Type": "application/json"\n}');
  const [body, setBody] = useState('{\n  \n}');
  const [auth, setAuth] = useState({ type: 'none', username: '', password: '', token: '' });
  const [queryParams, setQueryParams] = useState([{ key: '', value: '' }]);
  const [loading, setLoading] = useState(false);
  
  // Response states
  const [response, setResponse] = useState(null);
  const [responseTime, setResponseTime] = useState(null);
  const [responseStatus, setResponseStatus] = useState(null);
  const [responseSize, setResponseSize] = useState(null);
  const [error, setError] = useState(null);
  
  // History states
  const [history, setHistory] = useState([]);
  const [activeTab, setActiveTab] = useState('request');
  
  // Load saved requests from localStorage on initial render
  useEffect(() => {
    const savedHistory = localStorage.getItem('apiTesterHistory');
    if (savedHistory) {
      setHistory(JSON.parse(savedHistory));
    }
  }, []);
  
  // Build the final URL with query parameters
  const buildUrl = () => {
    let finalUrl = url;
    const params = new URLSearchParams();
    
    queryParams.forEach(param => {
      if (param.key && param.value) {
        params.append(param.key, param.value);
      }
    });
    
    const queryString = params.toString();
    if (queryString) {
      finalUrl += `?${queryString}`;
    }
    
    return finalUrl;
  };
  
  // Handle sending the request
  const sendRequest = async () => {
    setLoading(true);
    setError(null);
    setResponse(null);
    setResponseStatus(null);
    setResponseTime(null);
    setResponseSize(null);
    
    try {
      // Parse headers
      let parsedHeaders = {};
      try {
        parsedHeaders = JSON.parse(headers);
      } catch (e) {
        setError(`Invalid JSON in headers: ${e.message}`);
        setLoading(false);
        return;
      }
      
      // Add authorization headers
      if (auth.type === 'basic') {
        parsedHeaders['Authorization'] = `Basic ${btoa(`${auth.username}:${auth.password}`)}`;
      } else if (auth.type === 'bearer') {
        parsedHeaders['Authorization'] = `Bearer ${auth.token}`;
      }
      
      // Parse request body for methods that need it
      let parsedBody = null;
      if (['POST', 'PUT', 'PATCH'].includes(method) && body.trim()) {
        try {
          parsedBody = JSON.parse(body);
        } catch (e) {
          setError(`Invalid JSON in request body: ${e.message}`);
          setLoading(false);
          return;
        }
      }
      
      // Create request config
      const config = {
        method: method,
        url: buildUrl(),
        headers: parsedHeaders,
        data: parsedBody,
      };
      
      // Record start time
      const startTime = performance.now();
      
      // Send request
      const res = await axios(config);
      
      // Calculate request time
      const endTime = performance.now();
      const requestTime = (endTime - startTime).toFixed(2);
      
      // Set response data
      setResponse(res.data);
      setResponseStatus(res.status);
      setResponseTime(requestTime);
      setResponseSize(JSON.stringify(res.data).length);
      
      // Save to history
      const newHistoryItem = {
        id: Date.now(),
        url: buildUrl(),
        method,
        headers: parsedHeaders,
        body: parsedBody,
        timestamp: new Date().toISOString(),
        responseStatus: res.status,
        responseTime: requestTime
      };
      
      const newHistory = [newHistoryItem, ...history].slice(0, 10); // Keep only the last 10 requests
      setHistory(newHistory);
      localStorage.setItem('apiTesterHistory', JSON.stringify(newHistory));
      
      // Switch to response tab
      setActiveTab('response');
    } catch (err) {
      setError(err.response ? 
        `Error: ${err.response.status} ${err.response.statusText}` : 
        `Error: ${err.message}`
      );
      setResponseStatus(err.response ? err.response.status : null);
      
      if (err.response && err.response.data) {
        setResponse(err.response.data);
      }
    }
    
    setLoading(false);
  };
  
  // Load a request from history
  const loadRequest = (item) => {
    setUrl(item.url);
    setMethod(item.method);
    setHeaders(JSON.stringify(item.headers, null, 2));
    setBody(item.body ? JSON.stringify(item.body, null, 2) : '{\n  \n}');
    
    // Extract query params from URL
    const urlObj = new URL(item.url);
    const params = [];
    for (const [key, value] of urlObj.searchParams.entries()) {
      params.push({ key, value });
    }
    if (params.length === 0) {
      params.push({ key: '', value: '' });
    }
    setQueryParams(params);
    
    // Set the base URL without query params
    setUrl(`${urlObj.protocol}//${urlObj.host}${urlObj.pathname}`);
    
    // Switch to request tab
    setActiveTab('request');
  };
  
  // Clear history
  const clearHistory = () => {
    setHistory([]);
    localStorage.removeItem('apiTesterHistory');
  };
  
  // Add new query parameter field
  const addQueryParam = () => {
    setQueryParams([...queryParams, { key: '', value: '' }]);
  };
  
  // Update query parameter
  const updateQueryParam = (index, field, value) => {
    const newParams = [...queryParams];
    newParams[index][field] = value;
    setQueryParams(newParams);
  };
  
  // Remove query parameter
  const removeQueryParam = (index) => {
    if (queryParams.length > 1) {
      const newParams = [...queryParams];
      newParams.splice(index, 1);
      setQueryParams(newParams);
    } else {
      setQueryParams([{ key: '', value: '' }]);
    }
  };
  
  return (
    <Container fluid className="api-tester">
      <Row className="header">
        <Col>
          <h1 className="text-center my-3">React API Tester</h1>
        </Col>
      </Row>
      
      <Row className="main-content">
        <Col md={3} className="history-sidebar">
          <div className="history-header">
            <h4>History</h4>
            <Button 
              variant="outline-danger" 
              size="sm" 
              onClick={clearHistory}
              disabled={history.length === 0}
            >
              <FaTrash /> Clear
            </Button>
          </div>
          
          <div className="history-list">
            {history.length > 0 ? (
              history.map((item) => (
                <div 
                  key={item.id} 
                  className="history-item"
                  onClick={() => loadRequest(item)}
                >
                  <div className={`method-badge ${item.method.toLowerCase()}`}>
                    {item.method}
                  </div>
                  <div className="history-item-details">
                    <div className="history-item-url">{new URL(item.url).pathname}</div>
                    <div className="history-item-meta">
                      <span className={`status-code status-${Math.floor(item.responseStatus/100)}xx`}>
                        {item.responseStatus}
                      </span>
                      <span>{item.responseTime} ms</span>
                      <span>{new Date(item.timestamp).toLocaleTimeString()}</span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-history">No history yet</div>
            )}
          </div>
        </Col>
        
        <Col md={9}>
          <Tabs activeKey={activeTab} onSelect={(k) => setActiveTab(k)}>
            <Tab eventKey="request" title="Request">
              <Form className="request-form">
                <Row className="url-row">
                  <Col md={2}>
                    <Form.Select 
                      value={method} 
                      onChange={(e) => setMethod(e.target.value)}
                      className="method-select"
                    >
                      <option value="GET">GET</option>
                      <option value="POST">POST</option>
                      <option value="PUT">PUT</option>
                      <option value="PATCH">PATCH</option>
                      <option value="DELETE">DELETE</option>
                      <option value="OPTIONS">OPTIONS</option>
                      <option value="HEAD">HEAD</option>
                    </Form.Select>
                  </Col>
                  <Col md={8}>
                    <Form.Control
                      type="text"
                      placeholder="Enter request URL"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                    />
                  </Col>
                  <Col md={2}>
                    <Button 
                      variant="primary" 
                      onClick={sendRequest} 
                      disabled={!url || loading}
                      className="send-button"
                    >
                      {loading ? (
                        <Spinner animation="border" size="sm" />
                      ) : (
                        <>
                          <FaPlay /> Send
                        </>
                      )}
                    </Button>
                  </Col>
                </Row>
                
                <Tabs defaultActiveKey="params" className="request-tabs">
                  <Tab eventKey="params" title="Params">
                    <div className="params-container">
                      {queryParams.map((param, index) => (
                        <Row key={index} className="query-param-row">
                          <Col md={5}>
                            <Form.Control
                              placeholder="Parameter name"
                              value={param.key}
                              onChange={(e) => updateQueryParam(index, 'key', e.target.value)}
                            />
                          </Col>
                          <Col md={5}>
                            <Form.Control
                              placeholder="Value"
                              value={param.value}
                              onChange={(e) => updateQueryParam(index, 'value', e.target.value)}
                            />
                          </Col>
                          <Col md={2}>
                            <Button 
                              variant="outline-danger" 
                              onClick={() => removeQueryParam(index)}
                              size="sm"
                            >
                              &times;
                            </Button>
                          </Col>
                        </Row>
                      ))}
                      <Button 
                        variant="outline-secondary" 
                        size="sm" 
                        onClick={addQueryParam}
                        className="add-param-btn"
                      >
                        Add Parameter
                      </Button>
                    </div>
                  </Tab>
                  
                  <Tab eventKey="headers" title="Headers">
                    <div className="editor-container">
                      <Editor
                        height="200px"
                        language="json"
                        value={headers}
                        onChange={setHeaders}
                        options={{ minimap: { enabled: false } }}
                      />
                    </div>
                  </Tab>
                  
                  <Tab eventKey="body" title="Body">
                    <div className="editor-container">
                      <Editor
                        height="200px"
                        language="json"
                        value={body}
                        onChange={setBody}
                        options={{ minimap: { enabled: false } }}
                      />
                    </div>
                  </Tab>
                  
                  <Tab eventKey="auth" title="Auth">
                    <div className="auth-container">
                      <Form.Group className="mb-3">
                        <Form.Label>Type</Form.Label>
                        <Form.Select 
                          value={auth.type} 
                          onChange={(e) => setAuth({...auth, type: e.target.value})}
                        >
                          <option value="none">No Auth</option>
                          <option value="basic">Basic Auth</option>
                          <option value="bearer">Bearer Token</option>
                        </Form.Select>
                      </Form.Group>
                      
                      {auth.type === 'basic' && (
                        <>
                          <Form.Group className="mb-3">
                            <Form.Label>Username</Form.Label>
                            <Form.Control 
                              type="text" 
                              value={auth.username} 
                              onChange={(e) => setAuth({...auth, username: e.target.value})}
                            />
                          </Form.Group>
                          <Form.Group className="mb-3">
                            <Form.Label>Password</Form.Label>
                            <Form.Control 
                              type="password" 
                              value={auth.password} 
                              onChange={(e) => setAuth({...auth, password: e.target.value})}
                            />
                          </Form.Group>
                        </>
                      )}
                      
                      {auth.type === 'bearer' && (
                        <Form.Group className="mb-3">
                          <Form.Label>Token</Form.Label>
                          <Form.Control 
                            type="text" 
                            value={auth.token} 
                            onChange={(e) => setAuth({...auth, token: e.target.value})}
                          />
                        </Form.Group>
                      )}
                    </div>
                  </Tab>
                </Tabs>
              </Form>
            </Tab>
            
            <Tab eventKey="response" title="Response">
              <div className="response-container">
                {error && (
                  <Alert variant="danger">{error}</Alert>
                )}
                
                {responseStatus && (
                  <div className="response-header">
                    <div className="response-status">
                      <span className={`status-badge status-${Math.floor(responseStatus/100)}xx`}>
                        Status: {responseStatus}
                      </span>
                    </div>
                    <div className="response-meta">
                      {responseTime && <span>Time: {responseTime} ms</span>}
                      {responseSize && <span>Size: {responseSize} bytes</span>}
                    </div>
                  </div>
                )}
                
                {response && (
                  <div className="response-body">
                    <SyntaxHighlighter language="json" style={docco} wrapLongLines={true}>
                      {JSON.stringify(response, null, 2)}
                    </SyntaxHighlighter>
                  </div>
                )}
                
                {loading && (
                  <div className="text-center p-5">
                    <Spinner animation="border" />
                    <p className="mt-3">Sending request...</p>
                  </div>
                )}
                
                {!loading && !response && !error && (
                  <div className="no-response">
                    <p>Send a request to see the response here</p>
                  </div>
                )}
              </div>
            </Tab>
          </Tabs>
        </Col>
      </Row>
    </Container>
  );
}

export default App;