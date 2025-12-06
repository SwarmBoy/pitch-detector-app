/**
 * Serial Communication Utility for ESP32 LED Control
 * Handles serial port connection, reading, and writing RGB values
 */

class SerialCommunication {
  constructor() {
    this.port = null;
    this.reader = null;
    this.writer = null;
    this.isConnected = false;
    this.onStatusChange = null;
    this.onDataReceived = null;
  }

  /**
   * Connect to the serial port
   * @param {number} baudRate - Default is 115200
   * @returns {Promise<boolean>} Success status
   */
  async connect(baudRate = 115200) {
    try {
      // Request port from user
      this.port = await navigator.serial.requestPort();

      // Open port with baud rate
      await this.port.open({ baudRate });

      this.isConnected = true;
      this._updateStatus('Connected to ESP32');

      // Set up reader for incoming data
      const textDecoder = new TextDecoderStream();
      const readableStreamClosed = this.port.readable.pipeTo(textDecoder.writable);
      this.reader = textDecoder.readable.getReader();

      // Set up writer for outgoing data
      const textEncoder = new TextEncoderStream();
      const writableStreamClosed = textEncoder.readable.pipeTo(this.port.writable);
      this.writer = textEncoder.writable.getWriter();

      // Start reading from serial (for debug messages)
      this._startReading();

      return true;
    } catch (error) {
      console.error('Error connecting to serial port:', error);
      this._updateStatus('Failed to connect: ' + error.message);
      return false;
    }
  }

  /**
   * Disconnect from the serial port
   */
  async disconnect() {
    try {
      if (this.reader) {
        await this.reader.cancel();
        this.reader = null;
      }

      if (this.writer) {
        await this.writer.close();
        this.writer = null;
      }

      if (this.port) {
        await this.port.close();
        this.port = null;
      }

      this.isConnected = false;
      this._updateStatus('Disconnected');
    } catch (error) {
      console.error('Error disconnecting:', error);
      this._updateStatus('Error disconnecting: ' + error.message);
    }
  }

  /**
   * Send RGB values to ESP32
   * @param {number} r - Red value (0-255)
   * @param {number} g - Green value (0-255)
   * @param {number} b - Blue value (0-255)
   */
  async sendRGBValues(r, g, b) {
    if (!this.writer || !this.isConnected) {
      console.warn('Serial port not connected');
      return;
    }

    try {
      // Convert 0-255 values to 0-3.3V range (inverted for common anode)
      const redVoltage = (3.3 - (r / 255 * 3.3)).toFixed(2);
      const greenVoltage = (3.3 - (g / 255 * 3.3)).toFixed(2);
      const blueVoltage = (3.3 - (b / 255 * 3.3)).toFixed(2);

      // Send as comma-separated values: "R,G,B\n"
      let message = `${redVoltage},${greenVoltage},${blueVoltage}\n`;

      await this.writer.write(message);
      this._updateStatus(`Sent: R=${redVoltage}V, G=${greenVoltage}V, B=${blueVoltage}V`);
    } catch (error) {
      console.error('Error sending data:', error);
      this._updateStatus('Error sending data: ' + error.message);
    }
  }

  /**
   * Send hex color to ESP32
   * @param {string} hexColor - Hex color string (e.g., '#FF0000')
   */
  async sendHexColor(hexColor) {
    // Remove # if present
    const hex = hexColor.replace('#', '');

    // Parse hex values
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);

    await this.sendRGBValues(r, g, b);
  }

  /**
   * Read from serial port (for debug messages)
   * @private
   */
  async _startReading() {
    try {
      while (this.reader) {
        const { value, done } = await this.reader.read();
        if (done) break;
        if (value) {
          console.log('ESP32:', value);
          if (this.onDataReceived) {
            this.onDataReceived(value);
          }
        }
      }
    } catch (error) {
      console.error('Error reading from serial:', error);
    }
  }

  /**
   * Update status and trigger callback
   * @private
   */
  _updateStatus(status) {
    if (this.onStatusChange) {
      this.onStatusChange(status);
    }
  }

  /**
   * Set callback for status changes
   * @param {Function} callback - Callback function
   */
  setStatusCallback(callback) {
    this.onStatusChange = callback;
  }

  /**
   * Set callback for data received
   * @param {Function} callback - Callback function
   */
  setDataCallback(callback) {
    this.onDataReceived = callback;
  }

  /**
   * Get connection status
   * @returns {boolean} Connection status
   */
  getConnectionStatus() {
    return this.isConnected;
  }
}

export default SerialCommunication;
