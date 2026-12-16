#include <cstdio>
#include <cmath>

#include "Data.h"

Data::Data(DatasetType dt)
{
    this->datasetType = dt;
    
    // Read parameters
    
    scanf("%d %d %d", &this->n, &this->p, &this->k);
    
    scanf("%lf %lf %lf", &this->collectionCost,
                            &this->transferCost,
                            &this->distributionCost);
    
    // Initialize arrays
    
    this->positions = new point[this->n];
    this->distances = new double*[this->n];
    this->amounts = new double*[this->n];
    
    for (int i = 0; i < this->n; ++i)
    {
        this->distances[i] = new double[this->n];
        this->amounts[i] = new double[this->n];
    }
    
    // Read remaining data
    
    if (this->datasetType == AP)
    {
        // Read positions
                
        for (int i = 0; i < this->n; ++i)
        {
            scanf("%lf %lf", &this->positions[i].x, &this->positions[i].y);
        }
        
        // Calculate distances between points
        
        this->calculateDistances();
        
        // Read amounts for transport
        
        for (int i = 0; i < this->n; ++i)
        {
            for (int j = 0; j < this->n; ++j)
            {
                scanf("%lf", &this->amounts[i][j]);
            }
        }
    }
    else if (this->datasetType == CAB)
    {
        // Read distances and amounts for transport
        
        for (int i = 0; i < this->n; ++i)
        {
            for (int j = 0; j < this->n; ++j)
            {
                scanf("%lf %lf", &this->distances[i][j], &this->amounts[i][j]);
            }
        }
    }
}

Data::~Data()
{
    // Uninitialize arrays
    
    delete [] this->positions;
    
    for (int i = 0; i < this->n; ++i)
    {
        delete [] this->distances[i];
        delete [] this->amounts[i];
    }
    
    delete [] this->distances;
    delete [] this->amounts;
}

void Data::calculateDistances()
{
    for (int i = 0; i < this->n; ++i)
    {
        this->distances[i][i] = 0;
        
        for (int j = 0; j < i; ++j)
        {
            this->distances[i][j] =
                sqrt( pow(this->positions[i].x - this->positions[j].x, 2.0)
                      + pow(this->positions[i].y - this->positions[j].y, 2.0));
            
            this->distances[i][j] /= 1000.0;
            
            this->distances[j][i] = this->distances[i][j];
        }
    }
}

double Data::getCost(int i, int j, double amount)
{
    return this->distances[i][j] * amount;
}

double Data::getCollectionCost(int i, int j, double amount)
{
    return this->collectionCost * this->getCost(i, j, amount);
}

double Data::getTransferCost(int i, int j, double amount)
{
    return this->transferCost * this->getCost(i, j, amount);
}

double Data::getDistributionCost(int i, int j, double amount)
{
    return this->distributionCost * this->getCost(i, j, amount);
}

double Data::getTotalCost(int start, int hubA, int hubB, int end)
{
    return this->getCollectionCost(start, hubA, this->amounts[start][end])
            + this->getTransferCost(hubA, hubB, this->amounts[start][end])
            + this->getDistributionCost(hubB, end, this->amounts[start][end]);
    
}