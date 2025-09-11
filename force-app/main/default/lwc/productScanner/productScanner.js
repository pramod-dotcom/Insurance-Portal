import { LightningElement, track, api } from 'lwc';
import getProductByCode from '@salesforce/apex/ProductScannerController.getProductByCode';
import addCartItem from '@salesforce/apex/ProductScannerController.addCartItem';
import removeCartItem from '@salesforce/apex/ProductScannerController.removeCartItem';
import createCart from '@salesforce/apex/ProductScannerController.createCart';
import getCartItems from '@salesforce/apex/ProductScannerController.getCartItems';

export default class ProductScanner extends LightningElement {
    @api contactId; // pass current Contact Id
    @track cartId;
    @track cartItems = [];
    videoElement;

    columns = [
        { label: 'Product Name', fieldName: 'productName' },
        { label: 'Product Code', fieldName: 'productCode' },
        { label: 'Price', fieldName: 'price', type: 'currency' },
        { label: 'Expiry Date', fieldName: 'expiryDate', type: 'date' },
        {
            type: 'button',
            typeAttributes: {
                label: 'Remove',
                name: 'remove',
                variant: 'destructive',
                iconName: 'utility:delete'
            }
        }
    ];

    connectedCallback() {
        this.ensureCart();
    }

    renderedCallback() {
        if (!this.videoElement) {
            this.initCamera();
        }
    }

    ensureCart() {
        if (!this.cartId) {
            createCart({ contactId: this.contactId })
                .then(cart => {
                    this.cartId = cart.Id;
                    this.loadCartItems();
                })
                .catch(err => console.error('Cart creation error:', err));
        }
    }

    loadCartItems() {
        getCartItems({ cartId: this.cartId })
            .then(items => {
                this.cartItems = items.map(i => ({
                    Id: i.Id,
                    productName: i.Product__r.Name,
                    productCode: i.Product__r.ProductCode,
                    price: i.Price__c,
                    expiryDate: i.Expiry_Date__c
                }));
            })
            .catch(err => console.error('Error loading items:', err));
    }

    initCamera() {
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
            .then(stream => {
                this.videoElement = this.template.querySelector('video');
                this.videoElement.srcObject = stream;
                this.videoElement.play();
                this.startScanning();
            })
            .catch(err => console.error("Camera access denied:", err));
    }

    startScanning() {
        const codeReader = new ZXing.BrowserBarcodeReader();
        codeReader.decodeFromVideoDevice(null, this.videoElement, (result, err) => {
            if (result) {
                this.handleBarcode(result.text);
            }
        });
    }

    handleBarcode(code) {
        getProductByCode({ code })
            .then(product => {
                if (product) {
                    this.addToCart(product);
                } else {
                    console.log('No product for code:', code);
                }
            })
            .catch(err => console.error('Error fetching product:', err));
    }

    addToCart(product) {
        addCartItem({
            cartId: this.cartId,
            productId: product.Id,
            expiryDate: product.Expiry_Date__c
        })
            .then(() => this.loadCartItems())
            .catch(err => console.error('Error adding product:', err));
    }

    handleRowAction(event) {
        if (event.detail.action.name === 'remove') {
            const itemId = event.detail.row.Id;
            removeCartItem({ cartItemId: itemId })
                .then(() => this.loadCartItems())
                .catch(err => console.error('Error removing item:', err));
        }
    }
}
